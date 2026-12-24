import { CURVE_POINTS, MOST_VOICES } from "./looks/limits";
import { fragmentFor, type Look, VERTEX } from "./shaders";

// Sharper than this costs more than anyone can see in soft light.
const HIGHEST_RATIO = 2;

// How far light can reach from the line or the chord, in pixels.
const REACH = 150;

export type Curve = { points: Float32Array; length: number };

/** Everything a shader needs to know about one move at one moment. */
export type Scene = {
    curve: Curve;
    /** How far along the line and the notes are, 0 to 1. */
    head: number;
    glide: number;
    /** Seconds since the harmony changed. */
    after: number;
    time: number;
    keeps: boolean;
    chord: { x: number; y: number };
    chordSize: { width: number; height: number };
    column: number;
    voices: Float32Array;
    scroll: { left: number; top: number };
};

type View = { width: number; height: number; keysHeight: number };

/** Samples a path at even steps, so light moves at an even speed. */
export function sampleCurve(path: string): Curve {
    const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "path",
    );
    element.setAttribute("d", path);
    const length = element.getTotalLength();
    const points = new Float32Array(CURVE_POINTS * 2);

    for (let i = 0; i < CURVE_POINTS; i += 1) {
        const share = i / (CURVE_POINTS - 1);
        const { x, y } = element.getPointAtLength(share * length);
        points.set([x, y], i * 2);
    }

    return { points, length };
}

function readColour(element: Element, name: string): number[] {
    const style = getComputedStyle(element);
    const hex = style.getPropertyValue(name).trim();

    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
}

function compile(
    gl: WebGLRenderingContext,
    type: number,
    source: string,
): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    return shader;
}

/** Draws moves on one canvas. Null means that WebGL is not available. */
export class Painter {
    private places = new Map<string, WebGLUniformLocation | null>();
    private view: View = { width: 0, height: 0, keysHeight: 0 };
    private ratio = 1;
    private palette = "";

    static create(canvas: HTMLCanvasElement, look: Look): Painter | null {
        const gl = canvas.getContext("webgl", {
            alpha: true,
            antialias: false,
            depth: false,
            premultipliedAlpha: true,
        });

        if (!gl) return null;

        const program = gl.createProgram()!;
        const fragment = fragmentFor(look);
        gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
        gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            const isLost = gl.isContextLost();

            for (const shader of gl.getAttachedShaders(program) ?? []) {
                const log = gl.getShaderInfoLog(shader);

                if (!isLost && log) console.error(log);
            }

            return null;
        }

        return new Painter(canvas, gl, program);
    }

    private constructor(
        private canvas: HTMLCanvasElement,
        private gl: WebGLRenderingContext,
        private program: WebGLProgram,
    ) {
        gl.useProgram(program);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());

        // One triangle that covers the whole canvas.
        const corners = new Float32Array([-1, -1, 3, -1, -1, 3]);
        gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
        const corner = gl.getAttribLocation(program, "corner");
        gl.enableVertexAttribArray(corner);
        gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    private place(name: string): WebGLUniformLocation | null {
        let place = this.places.get(name);

        if (place === undefined) {
            place = this.gl.getUniformLocation(this.program, name);
            this.places.set(name, place);
        }

        return place;
    }

    private number(name: string, value: number): void {
        this.gl.uniform1f(this.place(name), value);
    }

    /** Clears the canvas, and fits it to the map if that has changed. */
    begin(view: View): void {
        const { gl, canvas } = this;
        const ratio = Math.min(HIGHEST_RATIO, devicePixelRatio);
        const width = Math.round(view.width * ratio);
        const height = Math.round(view.height * ratio);

        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            gl.viewport(0, 0, width, height);
        }

        this.view = view;
        this.ratio = ratio;
        gl.uniform2f(this.place("uView"), view.width, view.height);
        this.number("uRatio", ratio);
        this.number("uKeysTop", view.height - view.keysHeight);
        this.readColours();
        gl.disable(gl.SCISSOR_TEST);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }

    /** Reads the colours again when the theme or composer changes. */
    private readColours(): void {
        const map = this.canvas.closest<HTMLElement>(".map-frame")!;
        const { classList } = document.documentElement;
        const isDark = classList.contains("dark");
        const palette = `${isDark} ${map.dataset.composer}`;

        if (palette === this.palette) return;

        this.palette = palette;
        this.number("uIsDark", isDark ? 1 : 0);
        this.gl.uniform3fv(this.place("uFelt"), readColour(map, "--line"));
        this.gl.uniform3fv(this.place("uGold"), readColour(map, "--sounding"));
    }

    draw(scene: Scene, reachesEveryKey: boolean): void {
        const { gl, view } = this;
        const { left, top } = scene.scroll;

        // The map is measured up from the keys, which never scroll away.
        const base = view.height - view.keysHeight - top;
        const points = scene.curve.points.slice();

        for (let i = 0; i < points.length; i += 2) {
            points[i] -= left;
            points[i + 1] += base;
        }

        const chordX = scene.chord.x - left;
        const chordY = scene.chord.y + base;
        const { width, height } = scene.chordSize;
        const voices = scene.voices.slice();

        for (let i = 0; i < voices.length; i += 3) {
            voices[i] -= left;
            voices[i + 1] -= left;
        }

        gl.uniform2fv(this.place("uCurve"), points);
        gl.uniform3fv(this.place("uVoices"), voices);
        gl.uniform2f(this.place("uChord"), chordX, chordY);
        gl.uniform2f(this.place("uChordHalf"), width / 2, height / 2);
        this.number("uLength", scene.curve.length);
        this.number("uHead", scene.head);
        this.number("uGlide", scene.glide);
        this.number("uAfter", scene.after);
        this.number("uTime", scene.time);
        this.number("uKeeps", scene.keeps ? 1 : 0);
        this.number("uColumn", scene.column);

        // Only the part of the map that the light can reach is shaded.
        const xs = points.filter((_, i) => i % 2 === 0);
        const ys = points.filter((_, i) => i % 2 === 1);
        const from = Math.min(chordX, ...xs) - REACH;
        const to = Math.max(chordX, ...xs) + REACH;
        const ceiling = Math.min(chordY, ...ys) - REACH;
        this.limit(
            reachesEveryKey ? 0 : from,
            reachesEveryKey ? view.width : to,
            ceiling,
        );
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    private limit(from: number, to: number, ceiling: number): void {
        const { gl, ratio, view } = this;
        const left = Math.max(0, from);
        const width = Math.max(0, Math.min(view.width, to) - left);
        const height = Math.max(0, view.height - Math.max(0, ceiling));
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(left * ratio, 0, width * ratio, height * ratio);
    }

    /** Copies the light on the keys, to lie above them. */
    copyKeys(target: HTMLCanvasElement): void {
        const { width, height } = this.canvas;
        const keys = Math.round(this.view.keysHeight * this.ratio);
        const context = target.getContext("2d")!;

        if (target.width !== width || target.height !== keys) {
            target.width = width;
            target.height = keys;
        }

        const top = height - keys;
        context.clearRect(0, 0, width, keys);
        context.drawImage(
            this.canvas,
            0, top, width, keys,
            0, 0, width, keys,
        );
    }

    /** Browsers allow only a few contexts, so this one is given back. */
    release(): void {
        this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
}

export function packVoices(
    glides: { from: number; steps: number; isBass: boolean }[],
    column: number,
): Float32Array {
    const voices = new Float32Array(MOST_VOICES * 3);

    // The bass comes last in the list, but must never be dropped.
    glides.slice(-MOST_VOICES).forEach(({ from, steps, isBass }, i) => {
        const start = (from + 0.5) * column;
        const end = start + steps * column;
        voices.set([start, end, isBass ? 1 : 0.4], i * 3);
    });

    return voices;
}
