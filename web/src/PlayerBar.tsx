import {
    Pause,
    Play,
    Repeat1,
    Route,
    SkipBack,
    SkipForward,
    Snail,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";

import { ChordLabel } from "./ChordLabel";
import { ClipTimeline } from "./ClipTimeline";
import { formatCount, formatPlace } from "./format";
import type { Change, Edge, Graph } from "./graph";
import type { Naming } from "./notation";
import type { Player } from "./usePlayer";
import { useSpaceKey } from "./useSpaceKey";

type Props = {
    graph: Graph;
    naming: Naming;
    active: Edge | null;
    clips: Change[];
    player: Player;
    onSelect: (node: string) => void;
    onEveryBass: () => void;
    onFollow: (clip: Change) => void;
};

/** Stays on screen, and shows the clip that is playing. */
export function PlayerBar(props: Props) {
    const { graph, naming, active, clips, player } = props;
    const canPlay = active !== null && clips.length > 0;
    const toggle = player.isPlaying ? player.pause : player.resume;
    useSpaceKey(canPlay ? toggle : null);

    if (!active) {
        return (
            <section className="player idle" aria-label="Player">
                <p>Play any move to hear it in real music.</p>
            </section>
        );
    }

    const clip = clips[player.index];
    const from = graph.nodes[active.from];
    const to = graph.nodes[active.to];
    const isOn = (moment: string) =>
        player.isPlaying && player.moment === moment ? "on" : "";

    const move = (
        <p className="player-move">
            <span className={isOn("first")}>
                <ChordLabel name={from} naming={naming} />
            </span>
            <span className="to">to</span>
            <span className={isOn("second")}>
                <ChordLabel name={to} naming={naming} />
            </span>
        </p>
    );

    if (!clip) {
        return (
            <section className="player" aria-label="Player">
                {move}
                <p className="player-clip">
                    Every example of this move has a lower note under the
                    chord.
                </p>
                <Button
                    className="follow"
                    variant="outline"
                    onClick={props.onEveryBass}
                >
                    Play them anyway
                </Button>
            </section>
        );
    }

    return (
        <section className="player" aria-label="Player">
            <div className="transport">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Previous clip"
                    disabled={player.index === 0}
                    onClick={() => player.play(player.index - 1)}
                >
                    <SkipBack />
                </Button>
                <Button
                    size="icon-lg"
                    aria-label={player.isPlaying ? "Pause" : "Play"}
                    title={player.isPlaying ? "Pause (Space)" : "Play (Space)"}
                    onClick={toggle}
                >
                    {player.isPlaying ? <Pause /> : <Play />}
                </Button>
                <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Next clip"
                    disabled={player.index >= clips.length - 1}
                    onClick={() => player.play(player.index + 1)}
                >
                    <SkipForward />
                </Button>
            </div>
            {move}
            <ClipDetails graph={graph} clip={clip} error={player.error} />
            <ClipTimeline clip={clip} player={player} />
            <div className="player-options">
                <p className="player-position">
                    {formatCount(player.index + 1)} of{" "}
                    {formatCount(clips.length)}
                </p>
                <Toggle
                    aria-label="Repeat this clip"
                    title="Repeat this clip"
                    pressed={player.isRepeating}
                    onPressedChange={player.setIsRepeating}
                >
                    <Repeat1 />
                </Toggle>
                <Toggle
                    aria-label="Half speed"
                    title="Half speed"
                    pressed={player.isSlow}
                    onPressedChange={player.setIsSlow}
                >
                    <Snail />
                </Toggle>
            </div>
            <div className="follow">
                <Button
                    variant="outline"
                    aria-label="Follow this piece"
                    onClick={() => props.onFollow(clip)}
                >
                    <Route />
                    <span className="wide-only">Follow this piece</span>
                </Button>
                <Button
                    variant="outline"
                    onClick={() => props.onSelect(active.to)}
                >
                    Continue from <ChordLabel name={to} naming={naming} />
                </Button>
            </div>
        </section>
    );
}

function ClipDetails(props: {
    graph: Graph;
    clip: Change;
    error: string;
}) {
    const { clip } = props;
    const piece = props.graph.pieces.find((p) => p.id === clip.piece)!;

    const place = formatPlace(
        piece.composer,
        clip.section,
        clip.measure,
    );

    return (
        <div className="player-clip">
            <p>
                <span className="swatch" data-composer={piece.composer} />
                <strong>{piece.composer}</strong>, {piece.title}
            </p>
            {props.error ? (
                <p role="alert">{props.error}</p>
            ) : (
                <p className="player-place">
                    {place}, in {clip.key}
                    {clip.modulates && ", changing key here"}
                    {clip.pedal && ", over a pedal point"}
                </p>
            )}
        </div>
    );
}
