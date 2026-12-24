import { useRef } from "react";

import { useFrame } from "./useFrame";

/** Draws itself from one chord to the next, where shaders cannot. */
export function TravellingLine(props: {
    path: string;
    width: number;
    isPlaying: boolean;
    /** How far along the line is now, 0 to 1. */
    getProgress: () => number;
}) {
    const line = useRef<SVGPathElement>(null);

    useFrame(props.isPlaying, () => {
        const { style } = line.current!;
        const progress = props.getProgress();
        style.visibility = progress > 0 ? "visible" : "hidden";
        style.strokeDashoffset = String(1 - progress);
    });

    return (
        <path
            ref={line}
            className="trail-next"
            d={props.path}
            strokeWidth={props.width}
            pathLength={1}
        />
    );
}
