import { memo, useEffect, useMemo, useRef } from "react";

import { ChordLabel } from "./ChordLabel";
import type { ChordName, Graph, Piece } from "./graph";
import type { Naming } from "./notation";
import { hasGapAfter, type Step } from "./useFollow";

// Where the current chord lands after scrolling, from the top.
const CHART_LEAD = 0.25;

// The side panel scrolls on wide screens, and the drawer on phones.
const SCROLLER = ".side-scroll, .moves-drawer .panel";

type KeyRun = { key: string; first: number; steps: Step[] };

/** Groups neighbouring chords that share a key. */
function groupByKey(steps: Step[]): KeyRun[] {
    const runs: KeyRun[] = [];

    steps.forEach((step, index) => {
        const last = runs.at(-1);

        if (last?.key === step.key) last.steps.push(step);
        else runs.push({ key: step.key, first: index, steps: [step] });
    });

    return runs;
}

/** Every chord of a piece in order, like a chart to read along with. */
export function FollowPanel(props: {
    getNames: (key: string) => Graph["nodes"];
    piece: Piece;
    steps: Step[];
    index: number;
    naming: Naming;
    onSeek: (time: number) => void;
}) {
    const { getNames, piece, steps, index, naming } = props;
    const chart = useRef<HTMLDivElement>(null);
    const runs = useMemo(() => groupByKey(steps), [steps]);

    useEffect(() => {
        const element = chart.current!;

        // Someone pointing at the chart is reading or choosing.
        if (element.matches(":hover")) return;

        const chip = element.querySelector("[aria-current]");
        const scroller = element.closest(SCROLLER);

        if (!chip || !scroller) return;

        const { top, bottom } = scroller.getBoundingClientRect();
        const place = chip.getBoundingClientRect();

        // Turns the page only when the chord leaves it.
        if (place.top < top || place.bottom > bottom) {
            scroller.scrollTop +=
                place.top - top - scroller.clientHeight * CHART_LEAD;
        }
    }, [index]);

    return (
        <div className="panel">
            <section className="chord-heading">
                <h2>{piece.title}</h2>
                <p>
                    Chords are placed from the home note of each key, so the
                    path starts afresh when the key changes. Press a chord
                    to jump to it.
                </p>
            </section>

            <div
                ref={chart}
                className="chart"
                onClick={(event) => {
                    const target = event.target as Element;
                    const chip = target.closest("[data-step]");

                    if (!chip) return;

                    const step = Number(chip.getAttribute("data-step"));
                    props.onSeek(steps[step].start);
                }}
            >
                {runs.map((run) => (
                    <section key={run.first}>
                        <h3>{run.key}</h3>
                        <div className="chart-chords">
                            {run.steps.map((step, offset) => (
                                <Chip
                                    key={offset}
                                    step={run.first + offset}
                                    name={getNames(run.key)[step.node]}
                                    naming={naming}
                                    isCurrent={
                                        run.first + offset === index
                                    }
                                    hasGap={hasGapAfter(
                                        steps,
                                        run.first + offset,
                                    )}
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

const Chip = memo(function Chip(props: {
    step: number;
    name: ChordName;
    naming: Naming;
    isCurrent: boolean;
    hasGap: boolean;
}) {
    return (
        <>
            <button
                className="chip"
                data-step={props.step}
                aria-current={props.isCurrent || undefined}
            >
                <ChordLabel name={props.name} naming={props.naming} />
            </button>
            {props.hasGap && <span title="Chord not known">…</span>}
        </>
    );
});
