const numbers = new Intl.NumberFormat("en-CA");

export function formatCount(count: number): string {
    return numbers.format(count);
}

export function plural(count: number, noun: string): string {
    return `${formatCount(count)} ${noun}${count === 1 ? "" : "s"}`;
}

export function formatTime(seconds: number): string {
    const whole = Math.floor(seconds);
    const rest = String(whole % 60).padStart(2, "0");

    return `${Math.floor(whole / 60)}:${rest}`;
}

/** Pop labels are timed on the recording, so they have no bars. */
export function formatPlace(
    composer: string,
    section: string,
    measure: string,
): string {
    if (composer === "Pop") {
        return [section, `At ${measure}`].filter(Boolean).join(", ");
    }

    return section ? `${section}, bar ${measure}` : `Bar ${measure}`;
}

export function formatShare(share: number): string {
    const percent = Math.round(share * 100);

    return percent < 1 ? "<1%" : `${percent}%`;
}
