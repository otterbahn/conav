import { CURVE_POINTS } from "./limits";

/** The line burns down like a fuse, and the chord catches fire. */
export const FUSE = `
vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float distance = near.y * uLength;
    float behind = uHead * uLength - distance;
    float gap = abs(near.x);
    float grain = noise(p * 0.22);
    float flicker = noise(vec2(distance * 0.2, uTime * 9.0));
    float isBurnt = smoothstep(0.0, 4.0, behind);
    float dying = exp(-uAfter * 4.0);

    // What has burnt keeps a few hot cracks.
    float cord = 1.0 - smoothstep(1.2 + grain, 2.4 + grain, gap);
    vec3 ash = mix(vec3(0.24, 0.17, 0.15), vec3(0.48, 0.36, 0.32), uIsDark);
    float cracks = smoothstep(0.55, 0.8, noise(vec2(distance * 0.35, 4.0)));
    float heat = max(exp(-behind / 42.0), cracks * 0.8 * exp(-uAfter));
    vec4 colour = paint(mix(ash, uFelt, clamp(heat, 0.0, 1.0)),
        cord * isBurnt * lingering(1.0));

    // Smoke drifts off the part that has just burnt.
    float way = uCurve[${CURVE_POINTS - 1}].x < uCurve[0].x ? 1.0 : -1.0;
    float up = near.x * way;
    float puff = cloud(vec2(distance * 0.035, up * 0.04 - uTime * 1.3));
    float smoke = smoothstep(0.42, 0.75, puff) * smoothstep(0.0, 14.0, up);
    smoke *= exp(-up / 38.0) * isBurnt * exp(-behind / 190.0) * dying;
    colour = over(paint(vec3(0.55), smoke * 0.5), colour);

    // The flame itself, leaning back along the cord.
    float reach = 9.0 + 8.0 * flicker;
    float flame = exp(-gap * gap / (reach * 5.0));
    flame *= smoothstep(-7.0, 3.0, behind) * exp(-max(behind, 0.0) / 17.0);
    vec3 blaze = mix(uFelt, uGold, smoothstep(0.2, 0.8, flame));
    colour = over(paint(blaze, flame * 1.25 * dying), colour);

    if (uAfter <= 0.0) return colour;

    // Flames lick up from behind the chord, then die down.
    float life = (1.0 - exp(-uAfter * 9.0)) * exp(-uAfter * 1.9);
    float rise = uChord.y - uChordHalf.y - p.y;
    float across = abs(p.x - uChord.x) / (uChordHalf.x + 6.0);
    float lick = cloud(vec2(p.x * 0.075, p.y * 0.05 + uTime * 3.4));
    float fire = lick * 1.55 - rise / (92.0 * life + 1.0) -
        0.55 * across * across;
    fire *= smoothstep(-1.0, 2.0, rise);
    float shape = smoothstep(0.06, 0.24, fire);
    vec3 warm = mix(uFelt, uGold, smoothstep(0.18, 0.62, fire));

    // An ember glow holds on around the edge.
    float outside = outsideChord(p);
    float ember = exp(-max(outside, 0.0) / 7.0) * step(0.0, outside) * life;
    colour = over(paint(uFelt, ember), colour);

    return over(paint(warm, shape * min(1.0, life * 2.4)), colour);
}
`;
