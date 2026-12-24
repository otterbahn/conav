/** A soft streak that blooms at the chord and spills onto its key. */
export const BLOOM = `
vec4 look(vec2 p) {
    vec2 near = nearCurve(p);
    float behind = (uHead - near.y) * uLength;
    float shown = smoothstep(-14.0, 10.0, behind);
    float gap = abs(near.x);
    vec3 light = mix(uGold, vec3(1.0, 0.95, 0.8), 0.25 * uIsDark);
    vec3 halo = mix(uFelt, uGold, 0.3 + 0.35 * uIsDark);
    vec4 colour = vec4(0.0);

    if (p.y < uKeysTop) {
        float tail = exp(-max(behind, 0.0) / 120.0) * exp(-uAfter * 2.6);
        float width = 7.0 + 15.0 * smoothstep(0.0, 130.0, behind);
        float soft = exp(-gap * gap / (width * width));
        float thread = 1.0 - smoothstep(1.0, 2.6, gap);
        colour = paint(uFelt, thread * shown * lingering(0.8));
        colour = over(paint(halo, soft * tail * shown * 0.6), colour);
        float core = exp(-gap * gap / 9.0) * tail * shown;
        colour = over(paint(light, core), colour);
    }

    if (uAfter <= 0.0) return colour;

    // The light opens quickly and leaves slowly.
    float open = 1.0 - exp(-uAfter * 9.0);
    float leave = exp(-uAfter * 2.4);
    float outside = outsideChord(p);

    if (p.y < uKeysTop) {
        float reach = 10.0 + 62.0 * open;
        float around = exp(-max(outside, 0.0) / reach * 1.9);
        vec2 way = normalize(p - uChord + 0.001);
        float shafts = noise(way * 5.0 + uTime * 0.35);
        around *= 0.65 + 0.6 * shafts;
        around *= smoothstep(-2.0, 2.0, outside);
        vec3 tint = mix(light, halo, smoothstep(4.0, 60.0, outside));
        colour = over(paint(tint, around * leave * 0.9), colour);
    }

    // Light runs down from the chord and lies on the key below it.
    float fall = (p.y - uChord.y) / max(uKeysTop - uChord.y, 1.0);
    float reached = smoothstep(fall * 0.12, fall * 0.12 + 0.1, uAfter);
    float spread = uColumn * (0.34 + 0.12 * fall);
    float beam = exp(-pow(abs(p.x - uChord.x) / spread, 3.0));
    beam *= step(p.y, uKeysTop) * step(0.0, p.y - uChord.y);
    beam *= smoothstep(-2.0, 2.0, outside);
    float pool = length((p - vec2(uChord.x, uKeysTop)) * vec2(1.0, 0.8));
    pool = exp(-pool / (uColumn * (0.3 + 0.9 * open)));
    pool *= step(uKeysTop, p.y);
    float spill = beam * reached * 0.4 + pool * open * 0.8;

    return over(paint(light, spill * leave), colour);
}
`;
