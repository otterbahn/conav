import {
    type RefObject,
    useLayoutEffect,
    useState,
    useSyncExternalStore,
} from "react";

export type Size = { width: number; height: number };

const wideScreen = matchMedia("(min-width: 60rem)");

function watchWidth(onChange: () => void): () => void {
    wideScreen.addEventListener("change", onChange);

    return () => wideScreen.removeEventListener("change", onChange);
}

/** Wide screens show the moves beside the map, not in a drawer. */
export function useIsWide(): boolean {
    return useSyncExternalStore(watchWidth, () => wideScreen.matches);
}

export type Frame = Size & {
    /** Space that a scrollbar takes, or 0 where they float. */
    bar: number;
};

/** Measures the scrollbars that a kind of element would have. */
function measureBar(element: HTMLElement): number {
    const probe = document.createElement("div");
    probe.className = element.className;
    probe.style.cssText =
        "position:absolute;visibility:hidden;width:99px;height:99px;" +
        "overflow:scroll";
    element.parentElement!.append(probe);
    const bar = probe.offsetWidth - probe.clientWidth;
    probe.remove();

    return bar;
}

/**
 * Measures the outside of a scrolling element, now and whenever it
 * changes. Its inside changes with its scrollbars, so fitting contents to
 * that could show and hide them forever.
 */
export function useFrameSize(ref: RefObject<HTMLElement | null>): Frame {
    const [frame, setFrame] = useState<Frame>({
        width: 0,
        height: 0,
        bar: 0,
    });

    useLayoutEffect(() => {
        const element = ref.current!;

        const measure = () => {
            const box = element.getBoundingClientRect();

            // Rounding up would make the contents overflow by a sliver.
            const width = Math.floor(box.width);
            const height = Math.floor(box.height);
            const bar = measureBar(element);

            setFrame((old) =>
                old.width === width &&
                old.height === height &&
                old.bar === bar
                    ? old
                    : { width, height, bar },
            );
        };

        measure();

        // This also runs when bars appear, so their width stays correct.
        const observer = new ResizeObserver(measure);
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    return frame;
}
