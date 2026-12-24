import { DITHER } from "./dither";
import { CURVE_POINTS } from "./limits";

/** Fire as old games drew it, in blocks of four colours. */
export const PIXELFIRE = `
${DITHER}
// Mixes neighbouring colours of a short palette by dithering.
vec4 burn(float heat, float threshold) {
    float level = floor(clamp(heat, 0.0, 1.0) * 4.0 + threshold * 0.95);
    vec3 hot = mix(uGold, vec3(1.0, 0.98, 0.86), 0.75);
    vec3 colour = uFelt * 0.6;
    colour = mix(colour, uFelt, step(1.5, level));
    colour = mix(colour, uGold, step(2.5, level));
    colour = mix(colour, hot, step(3.5, level));

    return paint(colour, step(0.5, level));
}

vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 cell = floor(p / BLOCK);
    vec2 q = (cell + 0.5) * BLOCK;
    float threshold = bayer(cell);
    vec2 near = nearCurve(q);
    float behind = (uHead - near.y) * uLength;
    float shown = step(0.0, behind);

    // The flames move in steps, at the pace of an old game.
    float tick = floor(uTime * 15.0) / 15.0;
    float lick = cloud(vec2(q.x * 0.075, q.y * 0.055 + tick * 3.8));

    // They stand on the line, tallest where it is still being drawn.
    float way = uCurve[${CURVE_POINTS - 1}].x < uCurve[0].x ? 1.0 : -1.0;
    float up = near.x * way;
    float fresh = exp(-max(behind, 0.0) / 95.0);
    float cool = exp(-uAfter * 2.4);
    float tall = 16.0 + 58.0 * fresh;
    float heat = (0.3 + 0.8 * fresh) * (0.2 + 1.5 * lick) - up / tall;
    heat *= shown * cool * step(-BLOCK * 0.6, up);
    heat *= step(0.004, near.y) * step(near.y, 0.996);

    if (uAfter > 0.0) {
        float life = (1.0 - exp(-uAfter * 10.0)) * exp(-uAfter * 1.7);
        float rise = uChord.y - uChordHalf.y - q.y;
        float across = abs(q.x - uChord.x) / (uChordHalf.x + 12.0);
        float blaze = life * (0.25 + 1.7 * lick) -
            max(rise, 0.0) / (150.0 * life + 1.0) - 0.45 * across * across;
        blaze *= step(-uChordHalf.y * 2.0, rise) * step(across, 1.15);
        heat = max(heat, blaze);
    }

    float line = step(abs(near.x), BLOCK * 0.55) * shown * lingering(0.8);

    return over(burn(heat, threshold), paint(uFelt, line));
}
`;
