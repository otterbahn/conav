import { AURORA } from "./looks/aurora";
import { BLOOM } from "./looks/bloom";
import { FUSE } from "./looks/fuse";
import { INK } from "./looks/ink";
import { LIGHTNING } from "./looks/lightning";
import { CURVE_POINTS, MOST_VOICES } from "./looks/limits";
import { PIXELFIRE } from "./looks/pixelfire";
import { PIXELS } from "./looks/pixels";
import { RIPPLES } from "./looks/ripples";
import { SILK } from "./looks/silk";
import { STRING } from "./looks/string";
import { WAVE } from "./looks/wave";

export const VERTEX = `
attribute vec2 corner;

void main() {
    gl_Position = vec4(corner, 0.0, 1.0);
}
`;

/**
 * Shared by every look. Distances are CSS pixels from the top left of the
 * map. Each look returns a colour that is already scaled by its opacity.
 */
const COMMON = `
precision highp float;

uniform vec2 uView;
uniform float uRatio;
uniform vec2 uCurve[${CURVE_POINTS}];
uniform float uLength;
uniform float uHead;
uniform float uAfter;
uniform float uTime;
uniform float uKeeps;
uniform float uIsDark;
uniform vec3 uFelt;
uniform vec3 uGold;
uniform vec2 uChord;
uniform vec2 uChordHalf;
uniform float uKeysTop;
uniform float uColumn;
uniform float uGlide;

// Start, end and strength of each note's way to the next chord.
uniform vec3 uVoices[${MOST_VOICES}];

float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);

    return fract(p.x * p.y);
}

float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float top = mix(hash(cell), hash(cell + vec2(1, 0)), f.x);
    float low = mix(hash(cell + vec2(0, 1)), hash(cell + 1.0), f.x);

    return mix(top, low, f.y);
}

float cloud(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 +
        noise(p * 4.3 + 19.0) * 0.15;
}

// Distance to the curve, signed by side, and the share along it.
vec2 nearCurve(vec2 p) {
    float best = 1e9;
    vec2 found = vec2(1e4, 0.0);

    for (int i = 0; i < ${CURVE_POINTS - 1}; i++) {
        vec2 a = uCurve[i];
        vec2 line = uCurve[i + 1] - a;
        vec2 toPoint = p - a;
        float t = dot(toPoint, line) / max(dot(line, line), 1e-4);
        t = clamp(t, 0.0, 1.0);
        vec2 gap = toPoint - line * t;
        float squared = dot(gap, gap);

        if (squared < best) {
            best = squared;
            float side = line.x * toPoint.y - line.y * toPoint.x;
            float along = (float(i) + t) / ${CURVE_POINTS - 1}.0;
            found = vec2(sqrt(squared) * (side < 0.0 ? -1.0 : 1.0), along);
        }
    }

    return found;
}

// Distance outside the chord that the move leads to.
float outsideChord(vec2 p) {
    vec2 gap = abs(p - uChord) - uChordHalf + 8.0;

    return length(max(gap, 0.0)) + min(max(gap.x, gap.y), 0.0) - 8.0;
}

vec4 paint(vec3 colour, float opacity) {
    float a = clamp(opacity, 0.0, 1.0);

    return vec4(colour * a, a);
}

vec4 over(vec4 top, vec4 under) {
    return top + under * (1.0 - top.a);
}

// Clips keep their line. A followed piece draws its own trail instead.
float lingering(float seconds) {
    return mix(1.0 - smoothstep(0.0, seconds, uAfter), 1.0, uKeeps);
}
`;

const MAIN = `
void main() {
    vec2 p = gl_FragCoord.xy / uRatio;
    p.y = uView.y - p.y;
    gl_FragColor = look(p);
}
`;

const LOOKS = {
    aurora: AURORA,
    bloom: BLOOM,
    fuse: FUSE,
    ink: INK,
    lightning: LIGHTNING,
    pixelfire: PIXELFIRE,
    pixels: PIXELS,
    ripples: RIPPLES,
    silk: SILK,
    string: STRING,
    wave: WAVE,
};

export type Look = keyof typeof LOOKS;

export function fragmentFor(look: Look): string {
    return COMMON + LOOKS[look] + MAIN;
}
