import {
    type CSSProperties,
    memo,
    type MouseEvent,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { ChordLabel } from "./ChordLabel";
import { formatShare } from "./format";
import {
    type ChordName,
    type Edge,
    type FilteredGraph,
    type Graph,
} from "./graph";
import { Keyboard } from "./Keyboard";
import { fitLabel } from "./labelSize";
import {
    badgePoint,
    bestScroll,
    CHORD_HEIGHT,
    chordPath,
    commonChords,
    fitMap,
    movePath,
    type Point,
    strongestMoves,
} from "./mapLayout";
import { type Motion, MotionCanvas, useShaders } from "./MotionCanvas";
import { type Naming, spokenName } from "./notation";
import { useSetting } from "./preferences";
import { TravellingLine } from "./TravellingLine";
import type { Player } from "./usePlayer";
import { easeUntil } from "./useFrame";
import { useFrameSize } from "./useScreen";

const LABEL_PADDING = 10;

// With nothing selected, only the busiest moves are drawn.
const BACKGROUND_EDGES = 28;

// Past this many chords, sliding them all to new places is too slow.
const MOST_SLIDING_CHORDS = 100;

// How long the light takes, in seconds. It arrives as the chord changes.
const LONGEST_TRAVEL = 1.1;

type Props = {
    graph: Graph;
    filtered: FilteredGraph;
    naming: Naming;
    visibleCount: number;
    selected: string | null;
    active: Edge | null;
    sounding: string | null;
    /** The exact chord sounding, for the keys. */
    played: string | null;
    player: Player;
    /** Whose colour the playing line takes. */
    composer: string | undefined;
    tintsEveryLine: boolean;
    /** Every move out of the selected chord. */
    moves: Edge[];
    moveLimit: number;
    showsAllMoves: boolean;
    onSelect: (node: string | null) => void;
    onPlay: (edge: Edge) => void;
};

export function ChordMap(props: Props) {
    const { graph, filtered, naming, selected, active, sounding } = props;
    const [letterKey] = useSetting("letterKey");
    const { player } = props;
    const { moves, moveLimit } = props;
    const scroller = useRef<HTMLDivElement>(null);
    const frame = useFrameSize(scroller);
    const [usesShaders, stopShaders] = useShaders();
    const [pointedKey, setPointedKey] = useState<string | null>(null);

    const strongest = useMemo(
        () => strongestMoves(moves, moveLimit, active),
        [moves, moveLimit, active],
    );
    const offered = props.showsAllMoves ? moves : strongest;

    const nodes = useMemo(() => {
        if (!selected) return commonChords(filtered, props.visibleCount);

        return new Set([selected, ...offered.map((edge) => edge.to)]);
    }, [filtered, props.visibleCount, selected, offered]);

    const view = useMemo(
        () => fitMap(filtered.counts, nodes, selected, frame),
        [filtered, nodes, selected, frame],
    );
    const { layout, keysHeight } = view;
    const { points, chordWidth } = layout;
    const busiest = useMemo(
        () => Math.max(1, ...filtered.counts.values()),
        [filtered],
    );
    const background = useMemo(
        () =>
            filtered.edges
                .filter((e) => nodes.has(e.from) && nodes.has(e.to))
                .slice(0, BACKGROUND_EDGES),
        [filtered, nodes],
    );

    // Rare moves get a line only while they are pointed at.
    const pointed = offered.find((edge) => edge.key === pointedKey);
    const drawn = selected
        ? strongestMoves(moves, moveLimit, active)
        : background;

    if (pointed && !drawn.includes(pointed)) drawn.push(pointed);

    const mostCommon = drawn[0]?.changes.length ?? 1;

    // Brings a chord into view, sideways on phones and up long stacks.
    function reveal(node: string | null, behavior: ScrollBehavior): void {
        const element = scroller.current;
        const point = node && points.get(node);

        if (!element || !point) return;

        const above = -point.y + 60;
        const lowest = point.y + CHORD_HEIGHT / 2 + 8;
        const room = view.height - keysHeight;
        const nearby = node === selected && !active ? strongest : [];
        const isCalm = matchMedia("(prefers-reduced-motion: reduce)");
        element.scrollTo({
            left: bestScroll(point, nearby, layout, view.width),

            // The scroller starts at the bottom, so upward is negative.
            // The chord never slips behind the keys, however short the map.
            top: Math.max(lowest, Math.min(0, room - above)),
            behavior: isCalm.matches ? "auto" : behavior,
        });
    }

    useEffect(() => reveal(selected, "smooth"), [selected, view.width]);

    useEffect(() => {
        if (sounding) reveal(sounding, "smooth");
    }, [sounding]);

    function handleClick(event: MouseEvent): void {
        const target = event.target as Element;
        const edgeKey = target
            .closest("[data-edge]")
            ?.getAttribute("data-edge");
        const node = target
            .closest("[data-node]")
            ?.getAttribute("data-node");
        const edge = [...drawn, ...offered].find((e) => e.key === edgeKey);

        if (edge) props.onPlay(edge);
        else props.onSelect(node ?? null);
    }

    function handlePoint(event: { target: EventTarget }): void {
        const target = (event.target as Element).closest("[data-edge]");
        setPointedKey(target?.getAttribute("data-edge") ?? null);
    }

    const { clip } = player;
    const isAnimated = !!(clip && active && selected && player.isPlaying);

    const motions: Motion[] = [];

    if (isAnimated) {
        const chord = points.get(active.to)!;
        motions.push({
            from: active.from,
            to: active.to,
            path: movePath(points.get(active.from)!, chord, layout),
            chord,
            change: clip.change,
            travel: Math.min(LONGEST_TRAVEL, clip.change - clip.start),
            keeps: true,
        });
    }

    const isSliding = points.size <= MOST_SLIDING_CHORDS;

    return (
        <div
            className="map-frame"
            data-composer={props.composer}
            data-tints={props.tintsEveryLine || undefined}
        >
            <div
                ref={scroller}
                className="map-scroller"
                onClick={handleClick}
                onPointerOver={handlePoint}
                onPointerLeave={() => setPointedKey(null)}
                onFocus={handlePoint}
            >
                {frame.width > 0 && (
                    <div className="map" style={{ width: layout.width }}>
                        <div
                            className={isSliding ? "stacks sliding" : "stacks"}
                            style={{ height: layout.height }}
                        >
                            <svg
                                className="edges"
                                width={layout.width}
                                height={layout.height}
                                viewBox={
                                    `0 ${-layout.height} ` +
                                    `${layout.width} ${layout.height}`
                                }
                                aria-hidden="true"
                            >
                                {drawn.map((edge) => {
                                    const from = points.get(edge.from)!;
                                    const to = points.get(edge.to)!;
                                    const weight =
                                        edge.changes.length / mostCommon;
                                    const path = selected
                                        ? movePath(from, to, layout)
                                        : chordPath(from, to, layout);

                                    return (
                                        <EdgeLine
                                            key={edge.key}
                                            edge={edge}
                                            path={path}
                                            weight={weight}
                                            isMove={selected !== null}
                                            isPointed={edge === pointed}
                                            isActive={edge === active}
                                            isAnimated={
                                                isAnimated && edge === active
                                            }
                                        />
                                    );
                                })}
                            </svg>

                            {isAnimated && !usesShaders && (
                                <svg
                                    className="edges trail"
                                    width={layout.width}
                                    height={layout.height}
                                    viewBox={
                                        `0 ${-layout.height} ` +
                                        `${layout.width} ${layout.height}`
                                    }
                                    aria-hidden="true"
                                >
                                    <TravellingLine
                                        path={motions[0].path}
                                        width={4}
                                        isPlaying={player.isPlaying}
                                        getProgress={() =>
                                            easeUntil(
                                                motions[0].change,
                                                motions[0].travel,
                                                player.getTime(),
                                            )
                                        }
                                    />
                                </svg>
                            )}

                            {[...points].map(([node, point]) => (
                                <Chord
                                    key={node}
                                    node={node}
                                    name={graph.nodes[node]}
                                    naming={naming}
                                    x={point.x}
                                    y={point.y}
                                    width={chordWidth}
                                    strength={Math.sqrt(
                                        (filtered.counts.get(node) ?? 0) /
                                            busiest,
                                    )}
                                    isSelected={node === selected}
                                    isSounding={node === sounding}
                                />
                            ))}

                            {selected &&
                                offered.map((edge) => (
                                    <PlayBadge
                                        key={edge.key}
                                        edge={edge}
                                        chord={points.get(edge.to)!}
                                        naming={naming}
                                        from={graph.nodes[edge.from]}
                                        to={graph.nodes[edge.to]}
                                        isActive={edge === active}
                                    />
                                ))}
                        </div>

                        <Keyboard
                            column={layout.column}
                            height={keysHeight}
                            chord={props.played ?? selected}
                            isSounding={sounding !== null}
                            naming={naming}
                            letterKey={letterKey}
                        />
                    </div>
                )}
            </div>
            {isAnimated && usesShaders && (
                <MotionCanvas
                    motions={motions}
                    view={view}
                    scroller={scroller}
                    isPlaying={player.isPlaying}
                    getTime={player.getTime}
                    onFail={stopShaders}
                />
            )}
        </div>
    );
}

type ChordProps = {
    node: string;
    name: ChordName;
    naming: Naming;
    x: number;
    y: number;
    width: number;
    strength: number;
    isSelected: boolean;
    isSounding: boolean;
    /** Not reached yet, when following a piece. */
    isAhead?: boolean;
};

export const Chord = memo(function Chord(props: ChordProps) {
    const { node, name, naming, x, y, width } = props;
    const largest = width > 70 ? 19 : 17;
    const fit = fitLabel(name, naming, width - LABEL_PADDING, largest);
    const classes = [
        "chord",
        props.isSelected && "selected",
        props.isSounding && "sounding",
        props.isAhead && "ahead",
    ];

    return (
        <button
            className={classes.filter(Boolean).join(" ")}
            data-node={node}
            style={{
                width,
                fontSize: fit.size,
                transform: `translate(${x - width / 2}px, ${y}px)`,
                "--strength": `${Math.round(props.strength * 100)}%`,
            } as CSSProperties}
            aria-pressed={props.isSelected}
            aria-label={spokenName(name, naming)}
        >
            <ChordLabel
                name={name}
                naming={naming}
                isTwoLine={fit.isTwoLine}
            />
        </button>
    );
});

/** Plays one move. It sits above the chord that the move leads to. */
const PlayBadge = memo(function PlayBadge(props: {
    edge: Edge;
    chord: Point;
    naming: Naming;
    from: ChordName;
    to: ChordName;
    isActive: boolean;
}) {
    const { x, y } = badgePoint(props.chord);
    const share = formatShare(props.edge.share);
    const from = spokenName(props.from, props.naming);
    const to = spokenName(props.to, props.naming);

    return (
        <button
            className="play-badge"
            data-edge={props.edge.key}
            style={{ transform: `translate(${x}px, ${y}px)` }}
            aria-pressed={props.isActive}
            aria-label={`Play ${from}, to ${to}: ${share}`}
        >
            {share}
        </button>
    );
});

function EdgeLine(props: {
    edge: Edge;
    path: string;
    weight: number;
    isMove: boolean;
    isPointed: boolean;
    isActive: boolean;
    /** Whether a bright line is drawing itself over this one. */
    isAnimated: boolean;
}) {
    const { edge, weight } = props;
    const isStrong = props.isPointed || props.isActive;
    const faintest = props.isMove ? 0.35 : 0.16;
    const classes = [
        "edge",
        props.isPointed && "pointed",
        props.isActive && "active",
        props.isAnimated && "animated",
    ];

    return (
        <g
            className={classes.filter(Boolean).join(" ")}
            data-edge={edge.key}
        >
            <path className="edge-target" d={props.path} />
            <path
                className="edge-line"
                d={props.path}
                strokeWidth={(isStrong ? 2.5 : 1.25) + 4 * weight}
                strokeOpacity={isStrong ? 1 : faintest + 0.4 * weight}
            />
        </g>
    );
}
