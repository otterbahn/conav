/** Strands stream along the line, then ring like a plucked string. */
export const STRING = `
vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float along = near.y;
    float distance = along * uLength;
    float behind = uHead * uLength - distance;
    float shown = smoothstep(0.0, 10.0, behind);

    // Both ends are held, as on a real string.
    float held = sin(3.14159 * min(1.0, along / max(uHead, 0.01)));
    float ring = exp(-uAfter * 3.2);
    float swing = held * ring * min(13.0, uLength * 0.09);
    vec4 colour = vec4(0.0);

    for (int i = 0; i < 5; i++) {
        float k = float(i);
        float travel = distance / (17.0 + 6.0 * k) - uTime * (9.0 + 2.5 * k);
        float pluck = sin(uAfter * (46.0 + 5.0 * k)) * sin(along * 9.425);
        float wave = mix(sin(travel + k * 1.9), pluck, step(0.001, uAfter));
        float gap = abs(near.x - wave * swing * (0.45 + 0.2 * k));
        float core = 1.0 - smoothstep(0.5, 1.7, gap);
        float glow = exp(-gap * 0.32) * 0.3 * (0.3 + ring);
        vec3 tint = mix(uFelt, uGold, i == 1 || i == 3 ? 0.85 : 0.1);
        colour = over(paint(tint, (core * 0.85 + glow) * shown), colour);
    }

    // The leading stretch burns brightest.
    float lead = exp(-max(behind, 0.0) / 46.0) * shown * ring;
    float heat = exp(-abs(near.x) * 0.16) * lead;
    vec3 hot = mix(uGold, vec3(1.0), 0.35 * uIsDark);
    colour = over(paint(hot, heat * 0.75), colour);

    return colour * lingering(0.9);
}
`;
