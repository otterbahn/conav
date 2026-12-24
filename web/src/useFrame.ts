import { useEffect } from "react";

export const calmMotion = matchMedia("(prefers-reduced-motion: reduce)");

/** Runs on every frame while playing, and once after any change. */
export function useFrame(isPlaying: boolean, draw: () => void): void {
    useEffect(() => {
        let frame = 0;

        const run = () => {
            draw();

            if (isPlaying) frame = requestAnimationFrame(run);
        };

        run();

        return () => cancelAnimationFrame(frame);
    });
}

/**
 * Share of a movement that ends exactly at the given time, 0 to 1. It
 * starts and stops gently. With reduced motion it happens all at once.
 */
export function easeUntil(
    arrival: number,
    length: number,
    time: number,
): number {
    if (time >= arrival) return 1;
    if (calmMotion.matches || length <= 0) return 0;

    const share = Math.max(0, 1 - (arrival - time) / length);

    return share * share * (3 - 2 * share);
}
