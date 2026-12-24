import { useEffect, useRef, useState } from "react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

import { type Drawing, engrave } from "./engraver";
import type { BarTime } from "./useFollow";
import { useFrameSize } from "./useScreen";

// The empty space around the notes, on both sides together.
const PADDING = 24;

export type Bars = { score: string; first: number; last: number };

type Shown = Bars & { drawing: Drawing | null };

/** Shows some bars of a score, which open larger when pressed. */
export function ScoreExcerpt(props: {
    bars: Bars;
    /** Drawn ahead of time, so the next page turns at once. */
    next?: Bars;
    title: string;
    place: string;
    isWide: boolean;
}) {
    const { bars, next, title, place, isWide } = props;
    const frame = useRef<HTMLDivElement>(null);
    const size = useFrameSize(frame);
    const [shown, setShown] = useState<Shown | null>(null);
    const { score, first, last } = bars;

    const request = (wanted: Bars) =>
        engrave({
            score: new URL(
                `scores/${wanted.score}.mxl`,
                document.baseURI,
            ).href,
            first: wanted.first,
            last: wanted.last,
            width: size.width - PADDING,
            height: size.height - PADDING,
            wraps: isWide,
        });

    useEffect(() => {
        if (size.width === 0) return;

        let isCurrent = true;

        request(bars).then((drawing) => {
            if (isCurrent) setShown({ ...bars, drawing });
        });

        if (next) request(next);

        return () => {
            isCurrent = false;
        };
    }, [score, first, last, size.width, size.height, isWide]);

    // The old bars stay while the next ones of the same piece are drawn.
    const isSamePiece = shown?.score === score;
    const drawing = isSamePiece ? shown.drawing : null;
    const hasFailed = isSamePiece && !shown.drawing;

    return (
        <div ref={frame} className="score">
            {drawing && (
                <Dialog>
                    <DialogTrigger
                        className="score-button"
                        title="Enlarge the score"
                    >
                        <img
                            src={drawing.image}
                            alt={`Score of ${title}, ${place}`}
                            width={drawing.width}
                            height={drawing.height}
                        />
                    </DialogTrigger>
                    <DialogContent className="score-dialog">
                        <DialogTitle>{title}</DialogTitle>
                        <DialogDescription>{place}</DialogDescription>
                        <img
                            src={drawing.image}
                            alt=""
                            style={{
                                aspectRatio:
                                    drawing.width / drawing.height,
                            }}
                        />
                    </DialogContent>
                </Dialog>
            )}
            {!drawing && (
                <p role="status">
                    {hasFailed
                        ? "The score did not load."
                        : "Loading score…"}
                </p>
            )}
        </div>
    );
}

/** Splits a score into pages of two bars, as they are written. */
export function pageOf(bars: BarTime[], index: number): Bars | undefined {
    const current = bars[index];

    if (!current) return undefined;

    const first = current.bar - ((current.bar + 1) % 2);
    const hasSecond = bars.some(
        (bar) => bar.score === current.score && bar.bar === first + 1,
    );

    return {
        score: current.score,
        first,
        last: hasSecond ? first + 1 : first,
    };
}
