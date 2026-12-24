import { type MouseEvent, useRef } from "react";

import type { Change } from "./graph";
import { useFrame } from "./useFrame";
import { clipSpan, type Player } from "./usePlayer";

/** Shows where the two chords fall in a clip. Press it to jump. */
export function ClipTimeline(props: { clip: Change; player: Player }) {
    const { clip, player } = props;
    const head = useRef<HTMLSpanElement>(null);
    const { from, to } = clipSpan(clip);

    const shareAt = (time: number) =>
        Math.min(1, Math.max(0, (time - from) / (to - from)));

    useFrame(player.isPlaying, () => {
        const time = player.isPlaying
            ? player.getTime()
            : (player.pausedAt ?? from);
        const share = shareAt(time);
        head.current!.style.left = `${share * 100}%`;
    });

    function jump(event: MouseEvent<HTMLDivElement>): void {
        const bar = event.currentTarget.getBoundingClientRect();
        const share = (event.clientX - bar.left) / bar.width;
        player.play(player.index, from + share * (to - from));
    }

    const start = shareAt(clip.start) * 100;
    const change = shareAt(clip.change) * 100;
    const end = shareAt(clip.end) * 100;

    // The buttons beside it do the same for keyboards.
    return (
        <div className="clip-timeline" aria-hidden="true" onClick={jump}>
            <span
                className={player.moment === "first" ? "part on" : "part"}
                style={{ left: `${start}%`, right: `${100 - change}%` }}
            />
            <span
                className={player.moment === "second" ? "part on" : "part"}
                style={{ left: `${change}%`, right: `${100 - end}%` }}
            />
            <span ref={head} className="clip-head" />
        </div>
    );
}
