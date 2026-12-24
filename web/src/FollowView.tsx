import { ArrowLeft, ListMusic } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer";

import { FollowBar } from "./FollowBar";
import { FollowMap } from "./FollowMap";
import { FollowPanel } from "./FollowPanel";
import { FollowScore } from "./FollowScore";
import { formatPlace } from "./format";
import type { Graph, Piece } from "./graph";
import { type Grouping, groupSteps } from "./grouping";
import { MotionPicker } from "./MotionPicker";
import type { Naming } from "./notation";
import { useSetting } from "./preferences";
import { homeOf, namesByKey } from "./transpose";
import { type PiecePath, useFollow } from "./useFollow";

const NO_PATH: PiecePath = { duration: 0, chords: [], bars: [] };

async function loadPath(piece: Piece): Promise<PiecePath> {
    const response = await fetch(`paths/${piece.id}.json`);

    if (!response.ok) throw new Error(response.statusText);

    return response.json();
}

/** Plays one whole recording while its chords draw a path. */
export function FollowView(props: {
    graph: Graph;
    piece: Piece;
    startAt: number;
    grouping: Grouping;
    naming: Naming;
    isWide: boolean;
    onExit: () => void;
}) {
    const { piece, naming, isWide } = props;
    const [letterKey] = useSetting("letterKey");
    const [followsPieceKey] = useSetting("followsPieceKey");
    const [path, setPath] = useState(NO_PATH);
    const [loadError, setLoadError] = useState("");
    const steps = useMemo(
        () => groupSteps(path.chords, props.grouping),
        [path, props.grouping],
    );
    const follower = useFollow(piece.audio, steps, props.startAt);
    const error = loadError || follower.error;

    useEffect(() => {
        let isCurrent = true;

        loadPath(piece).then(
            (loaded) => isCurrent && setPath(loaded),
            () => isCurrent && setLoadError("This piece did not load."),
        );

        return () => {
            isCurrent = false;
        };
    }, [piece]);

    /** Jumps to the next time a chord comes, or else to its first. */
    function jumpTo(node: string): void {
        const later = steps.findIndex(
            (step, i) => i > follower.index && step.node === node,
        );
        const index =
            later < 0 ? steps.findIndex((s) => s.node === node) : later;

        follower.seek(steps[index].start);
    }

    const step = steps[follower.index];
    const namesIn = useMemo(
        () => namesByKey(props.graph.nodes),
        [props.graph],
    );

    /** Picks the key to write letters in, while the piece is in another. */
    function letterKeyIn(pieceKey: string | undefined): string {
        const isOwn = followsPieceKey && pieceKey !== undefined;

        return isOwn ? homeOf(pieceKey) : letterKey;
    }

    const shownKey = letterKeyIn(step?.key);
    const graph = useMemo(
        () => ({ ...props.graph, nodes: namesIn(shownKey) }),
        [props.graph, namesIn, shownKey],
    );
    const score = path.bars.length > 0 && (
        <FollowScore
            piece={piece}
            bars={path.bars}
            follower={follower}
            place={
                step
                    ? formatPlace(piece.composer, step.section, step.measure)
                    : "Start"
            }
            isWide={isWide}
        />
    );

    const panel = (
        <FollowPanel
            getNames={(key) => namesIn(letterKeyIn(key))}
            piece={piece}
            steps={steps}
            index={follower.index}
            naming={naming}
            onSeek={follower.seek}
        />
    );

    return (
        <>
            <main className="stage">
                <div className="stage-bar">
                    <Button
                        variant="outline"
                        aria-label="All chords"
                        onClick={props.onExit}
                    >
                        <ArrowLeft />
                        {isWide && "All chords"}
                    </Button>
                    <p className="follow-title">
                        <span
                            className="swatch"
                            data-composer={piece.composer}
                        />
                        <strong>{piece.composer}</strong>, {piece.title}
                    </p>
                    {isWide && <MotionPicker />}
                    {!isWide && (
                        <Drawer>
                            <DrawerTrigger asChild>
                                <Button
                                    className="moves-button"
                                    variant="outline"
                                >
                                    <ListMusic />
                                    Chords
                                </Button>
                            </DrawerTrigger>
                            <DrawerContent className="moves-drawer">
                                <DrawerTitle className="sr-only">
                                    Chords
                                </DrawerTitle>
                                <DrawerDescription className="sr-only">
                                    Every chord in the order it is played
                                </DrawerDescription>
                                {panel}
                            </DrawerContent>
                        </Drawer>
                    )}
                </div>
                {!isWide && score}
                <FollowMap
                    graph={graph}
                    composer={piece.composer}
                    steps={steps}
                    follower={follower}
                    naming={naming}
                    letterKey={shownKey}
                    onJump={jumpTo}
                />
            </main>

            {isWide && (
                <aside aria-label="Chords">
                    {score}
                    <div className="side-scroll">{panel}</div>
                </aside>
            )}

            <FollowBar
                graph={graph}
                piece={piece}
                steps={steps}
                duration={path.duration}
                follower={follower}
                naming={naming}
                error={error}
            />
        </>
    );
}
