import { Fragment } from "react";

import { Button } from "@/components/ui/button";

import { ChordLabel } from "./ChordLabel";
import { formatCount, formatShare, plural } from "./format";
import {
    bassOf,
    composersOf,
    DEGREE_NAMES,
    type Edge,
    type FilteredGraph,
    type Graph,
    KEY_NAMES,
} from "./graph";
import { strongestMoves } from "./mapLayout";
import type { Naming } from "./notation";
import { useSetting } from "./preferences";
import { BassSetting } from "./Settings";
import { transposeNote } from "./transpose";

const OPENING_SUGGESTIONS = 10;

// The home chord on each of its notes.
const EXAMPLES = ["0:M:0", "0:M:4", "0:M:7"];

// Below this percentage, gaps would take up most of the bar.
const SHORT_BAR = 25;

type Props = {
    graph: Graph;
    filtered: FilteredGraph;
    naming: Naming;
    selected: string | null;
    active: Edge | null;
    moves: Edge[];
    moveLimit: number;
    showsAllMoves: boolean;
    onlyHeardBass: boolean;
    /** Whether some of the music is hidden. */
    isFiltered: boolean;
    onShowAllMoves: (isOn: boolean) => void;
    onPlay: (edge: Edge) => void;
    onHeardBass: (isOn: boolean) => void;
    onSources: () => void;
};

type ComposerCount = { composer: string; count: number };

/** Lists composers in one fixed order, so colours never swap places. */
function composerCounts(graph: Graph, edges: Edge[]): ComposerCount[] {
    return composersOf(graph)
        .map((composer) => ({
            composer,
            count: edges.reduce(
                (sum, edge) => sum + (edge.byComposer[composer] ?? 0),
                0,
            ),
        }))
        .filter(({ count }) => count > 0);
}

function emptyMessage(props: Props): string {
    if (!props.isFiltered) return "Nothing follows this chord.";

    if (props.selected) {
        return (
            "Nothing follows this chord in the music you chose. " +
            "Try including everyone, in all keys."
        );
    }

    return "The music you chose has no moves in these keys. Try all keys.";
}

export function Panel(props: Props) {
    const { filtered, selected, active, moves, moveLimit } = props;
    const suggestions = filtered.edges.slice(0, OPENING_SUGGESTIONS);
    const offered = props.showsAllMoves
        ? moves
        : strongestMoves(moves, moveLimit, active);
    const edges = selected ? offered : suggestions;
    const mostCommon = edges[0]?.changes.length ?? 1;

    return (
        <div className="panel">
            {selected ? (
                <ChordHeading {...props} node={selected} />
            ) : (
                <section className="chord-heading">
                    <h2>Pick a chord to see where it goes</h2>
                    <p>
                        Each chord stands above its bass note, so{" "}
                        {EXAMPLES.map((node, i) => (
                            <Fragment key={node}>
                                <ChordLabel
                                    name={props.graph.nodes[node]}
                                    naming={props.naming}
                                />
                                {[", ", " and ", ""][i]}
                            </Fragment>
                        ))}{" "}
                        are three different chords.
                    </p>
                </section>
            )}

            <section>
                <h3>{selected ? "Where it goes next" : "Common moves"}</h3>

                {edges.length === 0 && (
                    <p className="empty">{emptyMessage(props)}</p>
                )}

                <ComposerKey graph={props.graph} edges={edges} />

                <ul className="moves">
                    {edges.map((edge) => (
                        <MoveRow
                            key={edge.key}
                            graph={props.graph}
                            naming={props.naming}
                            edge={edge}
                            isActive={edge === active}
                            showsSource={!selected}
                            barScale={edge.changes.length / mostCommon}
                            onPlay={props.onPlay}
                        />
                    ))}
                </ul>

                {selected && moves.length > moveLimit && (
                    <Button
                        className="show-all"
                        variant="outline"
                        onClick={() =>
                            props.onShowAllMoves(!props.showsAllMoves)
                        }
                    >
                        {props.showsAllMoves
                            ? "Show only the strongest"
                            : `Show all ${formatCount(moves.length)} moves`}
                    </Button>
                )}
            </section>

            <footer className="panel-footer">
                <BassSetting
                    isOn={props.onlyHeardBass}
                    onChange={props.onHeardBass}
                />
                <Button variant="link" onClick={props.onSources}>
                    Sources and licences
                </Button>
            </footer>
        </div>
    );
}

function ChordHeading(props: Props & { node: string }) {
    const { graph, filtered, node } = props;
    const name = graph.nodes[node];
    const bass = bassOf(node);
    const [letterKey] = useSetting("letterKey");
    const place =
        props.naming === "letters"
            ? transposeNote(KEY_NAMES[bass], letterKey)
            : `scale degree ${DEGREE_NAMES[bass]}`;

    return (
        <section className="chord-heading">
            <h2 className="chord-title">
                <ChordLabel name={name} naming={props.naming} />
            </h2>
            <p>
                Bass on {place}. Takes part in{" "}
                {plural(filtered.counts.get(node) ?? 0, "move")}.
            </p>
        </section>
    );
}

/** Names the colours used in the bars below it. */
function ComposerKey(props: { graph: Graph; edges: Edge[] }) {
    const counts = composerCounts(props.graph, props.edges);

    if (counts.length === 0) return null;

    return (
        <ul className="composer-key" aria-label="Bar colours">
            {counts.map(({ composer }) => (
                <li key={composer}>
                    <span className="swatch" data-composer={composer} />
                    {composer}
                </li>
            ))}
        </ul>
    );
}

function MoveRow(props: {
    graph: Graph;
    naming: Naming;
    edge: Edge;
    isActive: boolean;
    showsSource: boolean;
    /** Bar length against the strongest move in the list, 0 to 1. */
    barScale: number;
    onPlay: (edge: Edge) => void;
}) {
    const { graph, edge, naming, isActive, showsSource } = props;
    const counts = composerCounts(graph, [edge]);
    const breakdown = counts
        .map(({ composer, count }) => `${composer} ${formatCount(count)}`)
        .join(", ");
    const width = Math.max(2, props.barScale * 100);

    return (
        <li>
            <button
                className="move"
                aria-pressed={isActive}
                title={breakdown}
                onClick={() => props.onPlay(edge)}
            >
                <span className="move-name">
                    {showsSource && (
                        <>
                            <ChordLabel
                                name={graph.nodes[edge.from]}
                                naming={naming}
                            />
                            <span className="to">to</span>
                        </>
                    )}
                    <ChordLabel
                        name={graph.nodes[edge.to]}
                        naming={naming}
                    />
                </span>
                <span className="move-count">
                    {plural(edge.changes.length, "time")} in{" "}
                    {plural(edge.pieceCount, "piece")}
                </span>
                {!showsSource && (
                    <span className="move-share">
                        {formatShare(edge.share)}
                    </span>
                )}
                <span
                    className={width < SHORT_BAR ? "bar short" : "bar"}
                    style={{ width: `${width}%` }}
                >
                    {counts.map(({ composer, count }) => (
                        <span
                            key={composer}
                            data-composer={composer}
                            style={{ flexGrow: count }}
                        />
                    ))}
                </span>
                {isActive && (
                    <span className="move-breakdown">{breakdown}</span>
                )}
            </button>
        </li>
    );
}
