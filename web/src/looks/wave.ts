import { MOST_VOICES } from "./limits";

/** Notes slide as light, then a wave spreads through the keys. */
export const WAVE = `
vec4 look(vec2 p) {
    vec4 colour = vec4(0.0);
    float height = 0.0;
    float slide = 0.0;
    float isMoving = sin(3.14159 * uGlide);

    for (int i = 0; i < ${MOST_VOICES}; i++) {
        vec3 voice = uVoices[i];

        if (voice.z <= 0.0) continue;

        // Before the change, each note leans toward its next key.
        float x = mix(voice.x, voice.y, uGlide);
        float stretch = uColumn * (0.34 + 0.3 * isMoving);
        float gap = (p.x - x) / stretch;
        slide += exp(-gap * gap) * isMoving * voice.z;

        if (uAfter <= 0.0) continue;

        // After it, every new note sends out a ring, the bass a big one.
        float far = abs(p.x - voice.y) - uAfter * 620.0;
        float packet = exp(-pow((far + 34.0) / 46.0, 2.0));
        height += sin(far / 12.0) * packet * voice.z *
            exp(-uAfter * 1.9);
    }

    if (p.y < uKeysTop) {
        vec2 near = nearCurve(p);
        float behind = (uHead - near.y) * uLength;
        float line = 1.0 - smoothstep(1.2, 2.6, abs(near.x));
        line *= smoothstep(0.0, 3.0, behind);
        colour = paint(uFelt, line * lingering(0.8));

        // The wave throws light up from the felt.
        float up = uKeysTop - p.y;
        float curtain = max(height, 0.0) * exp(-up / 26.0);
        curtain += slide * exp(-up / 11.0) * 0.5;
        vec3 tint = mix(uGold, uFelt, smoothstep(0.0, 50.0, up));

        return over(paint(tint, curtain * 0.95), colour);
    }

    float depth = (p.y - uKeysTop) / max(uView.y - uKeysTop, 1.0);
    float crest = max(height, 0.0) * (1.0 - 0.35 * depth);
    float trough = max(-height, 0.0) * (1.0 - 0.35 * depth);
    colour = paint(vec3(0.0), trough * 0.42);
    colour = over(paint(uFelt, slide * 0.5 * (1.0 - 0.6 * depth)), colour);

    return over(paint(uGold, crest * 0.85), colour);
}
`;
