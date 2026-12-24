import type { Reply, Request } from "./engraver.worker";

/** Some bars of a score, and the space they may fill. */
export type Excerpt = {
    /** The address of the score file. */
    score: string;
    /** Bars count from 1 in the file, whatever numbers they print. */
    first: number;
    last: number;
    width: number;
    height: number;
    /** Whether long excerpts may run over several lines. */
    wraps: boolean;
};

export type Drawing = { image: string; width: number; height: number };

const MOST_KEPT = 60;

const drawings = new Map<string, Promise<Drawing | null>>();
const waiting = new Map<number, (drawing: Drawing | null) => void>();
let worker: Worker | null = null;
let count = 0;

/** The engraving engine is large, so it loads with the first score. */
function getWorker(): Worker {
    if (worker) return worker;

    worker = new Worker(new URL("./engraver.worker.ts", import.meta.url), {
        type: "module",
    });

    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
        waiting.get(data.id)?.(data.drawing);
        waiting.delete(data.id);
    };

    worker.onerror = () => {
        waiting.forEach((resolve) => resolve(null));
        waiting.clear();
        worker = null;
    };

    return worker;
}

/** Draws part of a score away from the page, so nothing stutters. */
export function engrave(excerpt: Excerpt): Promise<Drawing | null> {
    const key = JSON.stringify(excerpt);
    const known = drawings.get(key);

    if (known) return known;

    const drawing = new Promise<Drawing | null>((resolve) => {
        const id = ++count;
        const request: Request = { ...excerpt, id };
        waiting.set(id, resolve);
        getWorker().postMessage(request);
    });

    // A failure may be a lost connection, so it can be tried again.
    drawing.then((drawn) => !drawn && drawings.delete(key));
    drawings.set(key, drawing);

    if (drawings.size > MOST_KEPT) {
        drawings.delete(drawings.keys().next().value!);
    }

    return drawing;
}
