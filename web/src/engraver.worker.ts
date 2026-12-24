import { VerovioToolkit } from "verovio/esm";
import createVerovioModule from "verovio/wasm";

import type { Drawing, Excerpt } from "./engraver";

export type Request = Excerpt & { id: number };
export type Reply = { id: number; drawing: Drawing | null };

type Layout = { svg: string; width: number; height: number };

// Drawn at full size, a staff is about 80 pixels tall.
const LARGEST = 0.42;

// An excerpt smaller than this is easier to read on two lines.
const SMALLEST = 0.3;

const OPTIONS = {
    adjustPageHeight: true,
    adjustPageWidth: true,
    footer: "none",
    header: "none",
    mnumInterval: 1,
    pageMarginBottom: 20,
    pageMarginLeft: 60,
    pageMarginRight: 10,
    pageMarginTop: 20,
    pageWidth: 60000,
    scale: 100,
    svgViewBox: true,
} as const;

const engine = createVerovioModule().then(
    (module) => new VerovioToolkit(module),
);
let loaded = "";
let queue = Promise.resolve();

async function load(toolkit: VerovioToolkit, score: string): Promise<void> {
    if (score === loaded) return;

    const response = await fetch(score);

    if (!response.ok) throw new Error(response.statusText);

    const data = await response.arrayBuffer();
    loaded = "";
    toolkit.resetOptions();
    toolkit.setOptions({ ...OPTIONS, breaks: "none" });

    if (!toolkit.loadZipDataBuffer(data)) throw new Error("Unreadable");

    loaded = score;
}

function lay(
    toolkit: VerovioToolkit,
    breaks: "none" | "auto",
    pageWidth: number,
): Layout {
    toolkit.setOptions({ breaks, pageWidth });
    toolkit.redoLayout();
    const svg = toolkit.renderToSVG(1);
    const box = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg);

    if (!box) throw new Error("Nothing was drawn");

    return { svg, width: Number(box[1]), height: Number(box[2]) };
}

/** Draws the bars as large as they fit, on one line or on more. */
async function draw(request: Request): Promise<Drawing> {
    const { first, last, width, height } = request;
    const toolkit = await engine;
    await load(toolkit, request.score);
    toolkit.select({ measureRange: `${first}-${last}` });

    const fit = (layout: Layout) =>
        Math.min(LARGEST, width / layout.width, height / layout.height);

    let best = lay(toolkit, "none", OPTIONS.pageWidth);

    if (request.wraps && fit(best) < SMALLEST && last > first) {
        const pageWidth = Math.round(width / SMALLEST);
        const wrapped = lay(toolkit, "auto", pageWidth);

        if (toolkit.getPageCount() === 1 && fit(wrapped) > fit(best)) {
            best = wrapped;
        }
    }

    const scale = fit(best);

    return {
        image: `data:image/svg+xml,${encodeURIComponent(best.svg)}`,
        width: Math.floor(best.width * scale),
        height: Math.floor(best.height * scale),
    };
}

// One toolkit holds one score, so excerpts are drawn in turn.
self.onmessage = ({ data }: MessageEvent<Request>) => {
    queue = queue.then(async () => {
        const drawing = await draw(data).catch(() => null);
        const reply: Reply = { id: data.id, drawing };
        self.postMessage(reply);
    });
};
