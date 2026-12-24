/** A ribbon twists along the line, then wraps itself round the chord. */
export const SILK = `
// Width and shading of a ribbon, by how far it has turned.
vec4 ribbon(float across, float turn, float widest) {
    float width = widest * abs(cos(turn)) + 0.9;
    float body = 1.0 - smoothstep(width - 0.8, width + 0.8, abs(across));
    float place = clamp(across / width, -1.0, 1.0);

    // Each side of the ribbon has its own colour.
    vec3 side = mix(uGold, uFelt, smoothstep(-0.12, 0.12, cos(turn)));
    float light = 0.74 + 0.26 * sin(turn * 2.0 + place * 1.4);
    float sheen = exp(-pow((place - sin(turn) * 0.7) * 3.2, 2.0));
    vec3 tint = mix(side * light, vec3(1.0, 0.95, 0.88), sheen * 0.38);

    return paint(tint, body);
}

vec4 look(vec2 p) {
    if (p.y > uKeysTop) return vec4(0.0);

    vec2 near = nearCurve(p);
    float distance = near.y * uLength;
    float behind = uHead * uLength - distance;
    float shown = smoothstep(0.0, 3.0, behind);
    float taper = min(1.0, distance / 40.0) *
        smoothstep(-2.0, 46.0, behind + uAfter * 200.0);

    // It is pulled flat into a line once the chord lands.
    float settled = exp(-uAfter * 1.9);
    float drift = sin(distance * 0.03 - uTime * 4.0) * 7.0 * taper * settled *
        min(1.0, (uLength - distance) / 40.0);
    float turn = distance * 0.042 - uTime * 3.2;
    float shade = 1.0 - smoothstep(2.0, 13.0, abs(near.x - drift - 4.0));
    vec4 colour = paint(vec3(0.0), shade * 0.16 * shown * settled * taper);
    vec4 silk = ribbon(near.x - drift, turn, 1.4 + 9.5 * taper * settled);
    colour = over(silk * shown * lingering(1.3), colour);

    if (uAfter <= 0.0) return colour;

    // The rest of the ribbon runs round the chord and slips away.
    float outside = outsideChord(p);
    vec2 way = p - uChord;
    float angle = atan(way.y / uChordHalf.y, way.x / uChordHalf.x);
    float round = fract(angle / 6.28318 + 0.75);
    float head = uAfter * 2.1;
    float tail = max(0.0, uAfter - 0.75) * 1.5;
    float isOn = smoothstep(0.0, 0.03, head - round) *
        smoothstep(0.0, 0.05, round - tail);

    // A whole number of turns joins up where the wrap began.
    float wrapTurn = round * 18.8496 - uTime * 3.2;
    vec4 wrap = ribbon(outside - 7.0, wrapTurn, 5.0);

    return over(wrap * isOn, colour);
}
`;
