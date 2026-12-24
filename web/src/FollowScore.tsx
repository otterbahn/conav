import { useMemo, useState } from "react";

import type { Piece } from "./graph";
import { pageOf, ScoreExcerpt } from "./ScoreExcerpt";
import { type BarTime, type Follower, lastStarted } from "./useFollow";
import { useFrame } from "./useFrame";

/** Turns the pages of the score while a recording plays. */
export function FollowScore(props: {
    piece: Piece;
    bars: BarTime[];
    follower: Follower;
    place: string;
    isWide: boolean;
}) {
    const { bars, follower } = props;
    const [index, setIndex] = useState(0);

    useFrame(follower.isPlaying, () =>
        setIndex(Math.max(0, lastStarted(bars, follower.getTime()))),
    );

    const [page, next] = useMemo(() => {
        const current = pageOf(bars, index);
        let following: ReturnType<typeof pageOf>;

        // The page after this one is not always the next one written.
        for (let i = index + 1; i < bars.length; i++) {
            following = pageOf(bars, i);

            const isTurned =
                following?.first !== current?.first ||
                following?.score !== current?.score;

            if (isTurned) break;
        }

        return [current, following];
    }, [bars, index]);

    if (!page) return null;

    return (
        <ScoreExcerpt
            bars={page}
            next={next}
            title={`${props.piece.composer}, ${props.piece.title}`}
            place={props.place}
            isWide={props.isWide}
        />
    );
}
