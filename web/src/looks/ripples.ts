/** A wake follows the line, then rings spread as if on water. */
export const RIPPLES = `
float rings(float distance, float front) {
    float packet = exp(-pow((distance - front + 30.0) / 34.0, 2.0));

    return sin((distance - front) * 0.34) * packet;
}

vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float gap = abs(near.x);
    float behind = (uHead - near.y) * uLength;
    float shown = smoothstep(0.0, 8.0, behind);

    // The wake opens out behind the tip, like that of a boat.
    float width = 4.0 + 30.0 * (1.0 - exp(-max(behind, 0.0) / 70.0));
    float wake = sin(gap * 0.62 - behind * 0.16);
    wake *= exp(-pow(gap / width, 2.0)) * exp(-max(behind, 0.0) / 150.0);
    float height = wake * shown * exp(-uAfter * 2.6);

    if (uAfter > 0.0) {
        float outside = outsideChord(p);
        float front = 175.0 * (1.0 - exp(-uAfter * 1.25));
        float fade = exp(-uAfter * 1.25);
        float wide = smoothstep(145.0, 60.0, outside);
        height += rings(outside, front) * fade * wide *
            smoothstep(-1.0, 4.0, outside);

        // The edge of the keys sends the rings back.
        vec2 mirror = vec2(uChord.x, 2.0 * uKeysTop - uChord.y);
        float echo = length(p - mirror) - (uKeysTop - uChord.y);
        height += rings(echo, front - uKeysTop + uChord.y) * fade * 0.7 *
            smoothstep(120.0, 40.0, echo) * smoothstep(-1.0, 4.0, outside);
    }

    float thread = 1.0 - smoothstep(1.0, 2.4, gap);
    vec4 colour = paint(uFelt, thread * shown * lingering(0.8));

    // Crests catch the light, and troughs fall into shadow.
    vec3 bright = mix(uFelt, mix(uGold, vec3(1.0), 0.35), uIsDark);
    vec3 dim = mix(uGold, uFelt, uIsDark);
    float crest = smoothstep(0.08, 0.75, height);
    float trough = smoothstep(0.08, 0.75, -height);
    colour = over(paint(dim, trough * 0.6), colour);

    return over(paint(bright, crest * 0.85), colour);
}
`;
