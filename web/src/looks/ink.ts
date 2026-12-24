/** Ink runs along the line, bleeds around the chord, then dries. */
export const INK = `
vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float grain = cloud(p * 0.045 + vec2(0.0, uTime * 0.12));
    float fine = noise(p * 0.28);
    float distance = near.y * uLength;
    float tip = uHead * uLength - distance + (grain - 0.5) * 18.0;
    tip = uHead >= 1.0 ? 20.0 : tip;
    float settled = 1.0 - exp(-uAfter * 3.0);
    float swell = 1.0 - smoothstep(0.0, 90.0, abs(tip - 26.0));
    float width = mix(3.5 + 5.5 * grain + 5.0 * swell, 2.0, settled);
    float edge = abs(near.x) + (fine - 0.5) * 3.0 * (1.0 - settled);
    float body = 1.0 - smoothstep(width - 1.0, width + 1.0, edge);
    body *= smoothstep(0.0, 5.0, tip);

    // Pigment gathers at the edge of wet ink.
    float rim = smoothstep(width * 0.35, width, edge);
    vec3 deep = mix(uFelt * 0.62, uFelt, uIsDark);
    vec3 thin = mix(uFelt, mix(uFelt, uGold, 0.45), uIsDark);
    float strength = mix(0.78, 1.0, rim) * lingering(0.8);
    vec4 colour = paint(mix(thin, deep, rim), body * strength);

    if (uAfter <= 0.0) return colour;

    float outside = outsideChord(p);
    float size = 50.0 * (1.0 - exp(-uAfter * 5.0));
    float shore = outside + (grain - 0.5) * 54.0 + (fine - 0.5) * 2.0;
    float pool = 1.0 - smoothstep(size - 2.0, size + 1.5, shore);
    pool *= smoothstep(-1.0, 1.5, outside);
    float shoreline = exp(-abs(shore - size) * 0.22);

    // It dries in patches, not all at once.
    float dry = smoothstep(0.35, 1.7, uAfter);
    float left = smoothstep(dry * 1.25 - 0.25, dry * 1.25, grain);
    float wash = (0.3 + 0.5 * shoreline) * left * (1.0 - dry);
    vec3 tint = mix(thin, deep, shoreline);

    return over(paint(tint, pool * wash), colour);
}
`;
