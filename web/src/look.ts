import type { Look } from "./shaders";

/** A plain line needs no shader, and draws itself. */
export type MotionLook = Look | "plain";

/** How the way from one chord to the next can look. */
export const LOOKS: { value: MotionLook; label: string }[] = [
    { value: "pixels", label: "Pixels" },
    { value: "pixelfire", label: "Pixel fire" },
    { value: "string", label: "Plucked string" },
    { value: "silk", label: "Silk ribbon" },
    { value: "aurora", label: "Aurora" },
    { value: "ripples", label: "Ripples" },
    { value: "bloom", label: "Bloom" },
    { value: "ink", label: "Ink" },
    { value: "wave", label: "Key wave" },
    { value: "fuse", label: "Lit fuse" },
    { value: "lightning", label: "Lightning" },
    { value: "plain", label: "Plain line" },
];
