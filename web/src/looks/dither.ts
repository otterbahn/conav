/** Shared by the looks that are drawn in blocks. */
export const DITHER = `
const float BLOCK = 5.0;

float bayer2(vec2 cell) {
    cell = floor(cell);

    return fract(cell.x / 2.0 + cell.y * cell.y * 0.75);
}

// An even pattern of thresholds, from 0 to 1.
float bayer(vec2 cell) {
    return bayer2(cell * 0.25) / 16.0 + bayer2(cell * 0.5) / 4.0 +
        bayer2(cell);
}
`;
