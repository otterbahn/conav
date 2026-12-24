import { CURVE_POINTS } from "./limits";

/** Curtains of light hang over the line, then rise from the chord. */
export const AURORA = `
vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float distance = near.y * uLength;
    float behind = uHead * uLength - distance;
    float shown = smoothstep(-24.0, 36.0, behind);
    float leave = exp(-uAfter * 1.5);

    // Which side is up depends on the way the line runs.
    float way = uCurve[${CURVE_POINTS - 1}].x < uCurve[0].x ? 1.0 : -1.0;
    float up = near.x * way;
    float fold = noise(vec2(distance * 0.022 + uTime * 0.5, uTime * 0.35));
    float rays = noise(vec2(distance * 0.13 - uTime * 1.1, fold * 3.0));
    float height = 26.0 + 92.0 * fold;
    float body = up > 0.0 ? exp(-up / height * 2.4) : exp(up / 4.0);
    float glow = body * (0.35 + 0.8 * rays * rays) * shown * leave;

    // Past its ends the line has no side that is up.
    glow *= smoothstep(0.0, 0.08, near.y) * smoothstep(1.0, 0.93, near.y);

    vec3 low = mix(vec3(0.0, 0.58, 0.42), vec3(0.25, 0.95, 0.65), uIsDark);
    vec3 high = mix(vec3(0.45, 0.2, 0.75), vec3(0.62, 0.35, 1.0), uIsDark);
    vec3 tint = mix(low, high, smoothstep(0.1, 0.85, up / height));
    float thread = 1.0 - smoothstep(1.0, 2.4, abs(near.x));
    thread *= smoothstep(0.0, 6.0, behind) * lingering(0.9);
    vec4 colour = over(paint(tint, glow * 0.85), paint(uFelt, thread));

    if (uAfter <= 0.0) return colour;

    // The chord sends up a curtain of its own.
    float rise = uChord.y - uChordHalf.y - p.y;
    float sway = (noise(vec2(rise * 0.02, uTime * 1.2)) - 0.5) * 26.0;
    float across = abs(p.x - uChord.x + sway * smoothstep(0.0, 90.0, rise));
    float edge = 1.0 - smoothstep(uChordHalf.x * 0.55,
        uChordHalf.x + 16.0, across);
    float tall = 125.0 * (1.0 - exp(-uAfter * 5.0));
    float sheet = smoothstep(-1.0, 3.0, rise) * exp(-rise / tall * 2.6);
    float folds = noise(vec2(p.x * 0.11 + sway * 0.1, uTime * 0.9));
    sheet *= edge * (0.4 + 0.9 * folds) * leave;
    vec3 above = mix(low, high, smoothstep(0.1, 0.7, rise / tall));

    return over(paint(above, sheet), colour);
}
`;
