/** An arc of electricity crackles along the line and round the chord. */
export const LIGHTNING = `
// The arc changes shape in steps, but never flashes on and off.
float jag(float place, float seed) {
    float shape = floor(uTime * 13.0) * 7.3 + seed;

    return (noise(vec2(place * 0.035, shape)) - 0.5) * 1.3 +
        (noise(vec2(place * 0.11, shape + 3.0)) - 0.5) * 0.7 +
        (noise(vec2(place * 0.3, shape + 9.0)) - 0.5) * 0.3;
}

vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float distance = near.y * uLength;
    float behind = uHead * uLength - distance;
    float shown = smoothstep(0.0, 5.0, behind);
    float power = exp(-uAfter * 3.4);
    float held = min(1.0, distance / 26.0) *
        min(1.0, (uLength - distance) / 26.0);
    vec3 core = mix(uFelt, vec3(1.0, 0.97, 0.88), uIsDark);
    vec3 halo = mix(uGold, uFelt, 0.35);
    float thread = 1.0 - smoothstep(1.0, 2.2, abs(near.x));
    vec4 colour = paint(uFelt, thread * shown * lingering(0.7) *
        (1.0 - power));

    float sway = jag(distance, 0.0) * 34.0 * held;
    float gap = abs(near.x - sway);
    float light = exp(-gap / 8.0) * 0.6;
    float bolt = 1.0 - smoothstep(1.0, 2.2, gap);

    // Side arcs leave the main one and fade as they go.
    for (int i = 0; i < 4; i++) {
        float k = float(i);
        float start = uLength * (0.14 + 0.21 * k);
        float along = distance - start;
        float side = mod(k, 2.0) < 0.5 ? 1.0 : -1.0;
        float fork = jag(start, 0.0) * 34.0 * held + side * along * 0.6 +
            jag(distance, 20.0 + k) * 16.0;
        float isFork = smoothstep(0.0, 4.0, along) *
            (1.0 - smoothstep(20.0, 74.0, along));
        float reach = abs(near.x - fork);
        bolt = max(bolt, (1.0 - smoothstep(0.4, 1.5, reach)) * isFork * 0.8);
        light = max(light, exp(-reach / 5.0) * 0.35 * isFork);
    }

    colour = over(paint(halo, light * shown * power), colour);
    colour = over(paint(core, bolt * shown * power), colour);

    if (uAfter <= 0.0) return colour;

    // The charge runs round the chord until it is spent.
    float outside = outsideChord(p);
    vec2 way = normalize(p - uChord + 0.001);
    float spent = exp(-uAfter * 2.6);
    float size = 5.0 + 30.0 * (1.0 - exp(-uAfter * 8.0));

    for (int i = 0; i < 3; i++) {
        float shape = floor(uTime * 13.0) * 3.1 + float(i) * 11.0;
        float ragged = noise(way * 5.0 + shape) * 0.7 +
            noise(way * 14.0 + shape) * 0.3;
        float arc = abs(outside - ragged * size);
        float isOut = step(0.0, outside) * spent;
        colour = over(paint(halo, exp(-arc / 5.0) * 0.35 * isOut), colour);
        colour = over(
            paint(core, (1.0 - smoothstep(0.5, 1.7, arc)) * isOut),
            colour);
    }

    return colour;
}
`;
