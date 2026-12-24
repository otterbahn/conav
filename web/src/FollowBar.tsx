import { Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

import { ChordLabel } from "./ChordLabel";
import { formatPlace, formatTime } from "./format";
import type { Graph, Piece } from "./graph";
import type { Naming } from "./notation";
import type { Follower, Step } from "./useFollow";
import { useFrame } from "./useFrame";
import { useSpaceKey } from "./useSpaceKey";

// Pressing back this soon after a chord starts goes to the one before.
const RESTART_AFTER = 1;

export function FollowBar(props: {
    graph: Graph;
    piece: Piece;
    steps: Step[];
    duration: number;
    follower: Follower;
    naming: Naming;
    error: string;
}) {
    const { graph, piece, steps, follower, naming } = props;
    const { index } = follower;
    const step = steps[index];
    const toggle = follower.isPlaying ? follower.pause : follower.play;
    useSpaceKey(steps.length > 0 ? toggle : null);

    function goBack(): void {
        const isLate = follower.getTime() - step.start > RESTART_AFTER;
        follower.seek(steps[isLate ? index : Math.max(0, index - 1)].start);
    }

    return (
        <section className="player follow-bar" aria-label="Player">
            <div className="transport">
                <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Previous chord"
                    disabled={!step}
                    onClick={goBack}
                >
                    <SkipBack />
                </Button>
                <Button
                    size="icon-lg"
                    aria-label={follower.isPlaying ? "Pause" : "Play"}
                    disabled={steps.length === 0}
                    title={
                        follower.isPlaying ? "Pause (Space)" : "Play (Space)"
                    }
                    onClick={toggle}
                >
                    {follower.isPlaying ? <Pause /> : <Play />}
                </Button>
                <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Next chord"
                    disabled={index >= steps.length - 1}
                    onClick={() => follower.seek(steps[index + 1].start)}
                >
                    <SkipForward />
                </Button>
            </div>

            <div className="follow-now">
                {props.error ? (
                    <p role="alert">{props.error}</p>
                ) : (
                    step && (
                        <>
                            <strong className="follow-chord">
                                <ChordLabel
                                    name={graph.nodes[step.node]}
                                    naming={naming}
                                />
                            </strong>
                            <p>
                                {step.key}
                                <small>
                                    {formatPlace(
                                        piece.composer,
                                        step.section,
                                        step.measure,
                                    )}
                                </small>
                            </p>
                        </>
                    )
                )}
            </div>

            <Timeline duration={props.duration} follower={follower} />
        </section>
    );
}

function Timeline(props: { duration: number; follower: Follower }) {
    const { follower } = props;
    const duration = follower.getDuration() || props.duration;
    const [second, setSecond] = useState(0);

    // Whole seconds are enough, and spare most of the redraws.
    useFrame(follower.isPlaying, () =>
        setSecond(Math.floor(follower.getTime())),
    );

    return (
        <div className="timeline">
            <span>{formatTime(second)}</span>
            <Slider
                aria-label="Position"
                aria-valuetext={formatTime(second)}
                min={0}
                max={Math.max(1, Math.floor(duration))}
                value={[second]}
                disabled={duration === 0}
                onValueChange={([time]) => follower.seek(time)}
            />
            <span>{formatTime(duration)}</span>
        </div>
    );
}
