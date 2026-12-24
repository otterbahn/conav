import { DITHER } from "./dither";

/** Chunky blocks, shaded as old screens did with a few colours. */
export const PIXELS = `
${DITHER}
vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 cell = floor(p / BLOCK);
    vec2 q = (cell + 0.5) * BLOCK;
    float threshold = bayer(cell);
    vec2 near = nearCurve(q);
    float behind = (uHead - near.y) * uLength;
    float shown = step(0.0, behind);
    float gap = abs(near.x);
    float line = step(gap, BLOCK * 0.55) * shown * lingering(0.8);
    vec4 colour = paint(uFelt, line);

    // The trail thins out as it cools.
    float cool = exp(-uAfter * 3.0);
    float trail = exp(-gap / 15.0) * exp(-behind / 105.0) * shown * cool;
    float isLit = step(threshold + 0.04, trail * 1.25);
    vec3 tint = mix(uFelt, uGold, step(threshold, trail * 2.0 - 0.75));
    colour = over(paint(tint, isLit), colour);

    if (uAfter <= 0.0) return colour;

    // Square rings leave the chord a whole block at a time.
    vec2 away = abs(q - uChord) - uChordHalf;
    float outside = max(away.x, away.y);
    float front = floor(uAfter * 190.0 / BLOCK) * BLOCK;
    float ring = exp(-abs(outside - front) / 9.0);
    ring += exp(-abs(outside - front * 0.55) / 7.0) * 0.7;
    float fade = exp(-uAfter * 1.7) * smoothstep(130.0, 50.0, outside);
    float burst = ring * fade * step(0.0, outside);
    float isOn = step(threshold + 0.05, burst * 1.2);
    vec3 hue = mix(uFelt, uGold, step(0.42, burst));

    return over(paint(hue, isOn), colour);
}
`;
