import { type ReactNode, useEffect, useMemo, useRef } from "react";

import { Chord } from "./ChordMap";
import type { Graph } from "./graph";
import { Keyboard } from "./Keyboard";
import {
    CHORD_HEIGHT,
    chordPath,
    fitMap,
    type Layout,
} from "./mapLayout";
import { type Motion, MotionCanvas, useShaders } from "./MotionCanvas";
import type { Naming } from "./notation";
import type { LetterKey } from "./transpose";
import { TravellingLine } from "./TravellingLine";
import { type Follower, isJoined, type Step } from "./useFollow";
import { calmMotion, easeUntil } from "./useFrame";
import { useFrameSize } from "./useScreen";

// How long the line takes to reach the next chord, in seconds.
const LONGEST_TRAVEL = 0.7;

// The latest moves stay bright, then settle into the trail.
const BRIGHT_MOVES = 6;

// Quick chords overlap, so this many keep their light as it fades.
const FADING_MOVES = 3;

type Move = { from: string; to: string; count: number };

/** Counts every move made before the given step. */
function trailUntil(steps: Step[], index: number): Move[] {
    const trail = new Map<string, Move>();

    for (let i = 0; i < index; i += 1) {
        if (!isJoined(steps, i)) continue;

        const from = steps[i].node;
        const to = steps[i + 1].node;
        const key = `${from}>${to}`;
        const move = trail.get(key) ?? { from, to, count: 0 };
        move.count += 1;
        trail.set(key, move);
    }

    return [...trail.values()];
}

export function FollowMap(props: {
    graph: Graph;
    composer: string;
    steps: Step[];
    follower: Follower;
    naming: Naming;
    letterKey: LetterKey;
    onJump: (node: string) => void;
}) {
    const { graph, steps, follower, naming } = props;
    const { index, isSounding } = follower;
    const scroller = useRef<HTMLDivElement>(null);
    const frame = useFrameSize(scroller);
    const [usesShaders, stopShaders] = useShaders();

    const view = useMemo(() => {
        const counts = new Map<string, number>();

        for (const { node } of steps) {
            counts.set(node, (counts.get(node) ?? 0) + 1);
        }

        return fitMap(counts, new Set(counts.keys()), null, frame);
    }, [steps, frame]);
    const { layout, keysHeight } = view;

    const reached = useMemo(
        () => new Set(steps.slice(0, index + 1).map((step) => step.node)),
        [steps, index],
    );
    const current = steps[index]?.node ?? null;
    const sounding = isSounding ? current : null;

    const motions = useMemo(
        () => findMotions(steps, index, layout),
        [steps, index, layout],
    );

    // Scrolls only when the chord is out of view, so the map stays calm.
    useEffect(() => {
        const element = scroller.current;
        const point = current && layout.points.get(current);

        if (!element || !point) return;

        const room = view.height - keysHeight;
        const half = layout.column / 2;
        const { scrollLeft, scrollTop } = element;
        const isBeside =
            point.x - half >= scrollLeft &&
            point.x + half <= scrollLeft + view.width;

        // The scroller starts at the bottom, so upward is negative.
        const height = point.y - scrollTop;
        const isLevel =
            height <= -CHORD_HEIGHT / 2 && height >= CHORD_HEIGHT - room;

        if (isBeside && isLevel) return;

        element.scrollTo({
            left: isBeside ? scrollLeft : point.x - view.width / 2,
            top: isLevel ? scrollTop : Math.min(0, point.y + room / 2),
            behavior: calmMotion.matches ? "auto" : "smooth",
        });
    }, [current, layout]);

    return (
        <div className="map-frame" data-composer={props.composer} data-tints>
            <div
                ref={scroller}
                className="map-scroller"
                onClick={(event) => {
                    const target = event.target as Element;
                    const chord = target.closest("[data-node]");

                    if (chord) props.onJump(chord.getAttribute("data-node")!);
                }}
            >
                {frame.width > 0 && (
                    <div className="map" style={{ width: layout.width }}>
                        <div
                            className="stacks"
                            style={{ height: layout.height }}
                        >
                            <Trail
                                steps={steps}
                                follower={follower}
                                layout={layout}
                            />
                            <BrightPath
                                isPlain={!usesShaders}
                                steps={steps}
                                follower={follower}
                                layout={layout}
                            />
                            {[...layout.points].map(([node, point]) => (
                                <Chord
                                    key={node}
                                    node={node}
                                    name={graph.nodes[node]}
                                    naming={naming}
                                    x={point.x}
                                    y={point.y}
                                    width={layout.chordWidth}
                                    strength={1}
                                    isSelected={false}
                                    isSounding={node === sounding}
                                    isAhead={!reached.has(node)}
                                />
                            ))}
                        </div>
                        <Keyboard
                            column={layout.column}
                            height={keysHeight}
                            chord={
                                sounding && (steps[index].played ?? sounding)
                            }
                            isSounding={isSounding}
                            naming={naming}
                            letterKey={props.letterKey}
                        />
                    </div>
                )}
            </div>
            {usesShaders && frame.width > 0 && (
                <MotionCanvas
                    motions={motions}
                    view={view}
                    scroller={scroller}
                    isPlaying={follower.isPlaying}
                    getTime={follower.getTime}
                    onFail={stopShaders}
                />
            )}
        </div>
    );
}

type LineProps = { steps: Step[]; follower: Follower; layout: Layout };

function lineBetween(steps: Step[], index: number, layout: Layout) {
    const from = layout.points.get(steps[index].node)!;
    const to = layout.points.get(steps[index + 1].node)!;

    return chordPath(from, to, layout);
}

function Lines(props: { layout: Layout; children: ReactNode }) {
    const { width, height } = props.layout;

    return (
        <svg
            className="edges trail"
            width={width}
            height={height}
            viewBox={`0 ${-height} ${width} ${height}`}
            aria-hidden="true"
        >
            {props.children}
        </svg>
    );
}

/** Every move so far, behind the chords. Common ones are the heaviest. */
function Trail({ steps, follower, layout }: LineProps) {
    const { index } = follower;
    const trail = useMemo(() => trailUntil(steps, index), [steps, index]);

    return (
        <Lines layout={layout}>
            {trail.map(({ from, to, count }) => (
                <path
                    key={`${from}>${to}`}
                    d={chordPath(
                        layout.points.get(from)!,
                        layout.points.get(to)!,
                        layout,
                    )}
                    strokeWidth={Math.min(6, 1 + Math.log2(count))}
                    strokeOpacity={Math.min(0.5, 0.16 + 0.05 * count)}
                />
            ))}
        </Lines>
    );
}

/** The latest moves and the line now reaching out. */
function BrightPath(props: LineProps & { isPlain: boolean }) {
    const { steps, follower, layout } = props;
    const { index } = follower;
    const recent = [];

    for (let i = Math.max(0, index - BRIGHT_MOVES); i < index; i += 1) {
        if (isJoined(steps, i)) recent.push(i);
    }

    return (
        <Lines layout={layout}>
            {recent.map((i) => (
                <path
                    key={i}
                    className="trail-recent"
                    d={lineBetween(steps, i, layout)}
                    strokeOpacity={1 - (index - 1 - i) / BRIGHT_MOVES}
                />
            ))}
            {props.isPlain && isJoined(steps, index) && (
                <TravellingLine
                    path={lineBetween(steps, index, layout)}
                    width={3}
                    isPlaying={follower.isPlaying}
                    getProgress={() =>
                        easeUntil(
                            steps[index + 1].start,
                            travelTime(steps, index),
                            follower.getTime(),
                        )
                    }
                />
            )}
        </Lines>
    );
}

/** Seconds that the light takes to reach the next chord. */
function travelTime(steps: Step[], index: number): number {
    const length = steps[index + 1].start - steps[index].start;

    return Math.min(LONGEST_TRAVEL, length);
}

/** The move now under way, after the ones that are still fading. */
function findMotions(
    steps: Step[],
    index: number,
    layout: Layout,
): Motion[] {
    const motions = [];

    for (let i = Math.max(0, index - FADING_MOVES); i <= index; i += 1) {
        if (!isJoined(steps, i)) continue;

        const next = steps[i + 1];
        motions.push({
            from: steps[i].node,
            to: next.node,
            path: lineBetween(steps, i, layout),
            chord: layout.points.get(next.node)!,
            change: next.start,
            travel: travelTime(steps, i),
            keeps: false,
        });
    }

    return motions;
}
