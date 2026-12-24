import { useEffect, useRef } from "react";

// Space types here, or picks something.
const TYPING = "input, textarea, [contenteditable]";
const MENUS = "[role=listbox], [role=dialog]:not(.score-dialog)";

// Space already presses these when they are reached with Tab.
const CONTROLS = "button, a, [role=switch], [role=radio]";

let wasTabbed = false;

addEventListener("pointerdown", () => (wasTabbed = false), true);
addEventListener(
    "keydown",
    (event) => {
        if (event.key === "Tab") wasTabbed = true;
    },
    true,
);

function isFree(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    if (document.querySelector(MENUS)) return false;

    const target = event.target as Element;

    if (target.matches(TYPING)) return false;

    return !(wasTabbed && target.closest(CONTROLS));
}

/**
 * Runs an action when Space is pressed. A clicked button keeps the focus,
 * so Space would press it again if this did not come first.
 */
export function useSpaceKey(action: (() => void) | null): void {
    const latest = useRef(action);
    latest.current = action;

    useEffect(() => {
        let isHeld = false;

        const press = (event: KeyboardEvent) => {
            if (event.key !== " " || !latest.current) return;
            if (!isHeld && !isFree(event)) return;

            event.preventDefault();
            event.stopPropagation();

            if (!isHeld) latest.current();

            isHeld = true;
        };

        // Some browsers press a button only when the key comes up.
        const release = (event: KeyboardEvent) => {
            if (event.key !== " " || !isHeld) return;

            event.preventDefault();
            isHeld = false;
        };

        // The key can come up while another window has the focus.
        const forget = () => {
            isHeld = false;
        };

        addEventListener("keydown", press, true);
        addEventListener("keyup", release, true);
        addEventListener("blur", forget);

        return () => {
            removeEventListener("keydown", press, true);
            removeEventListener("keyup", release, true);
            removeEventListener("blur", forget);
        };
    }, []);
}
