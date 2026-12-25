import { Unlink } from "lucide-react";

import { Toggle } from "@/components/ui/toggle";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

import { ChordLabel } from "./ChordLabel";
import type { ChordName } from "./graph";
import type { Naming } from "./notation";
import { nameByRoot } from "./ownRoots";
import { useSetting } from "./preferences";

const HOVER_DELAY = 300;

const EXAMPLE: ChordName = {
    id: "4:Mm7:4",
    numeral: "V",
    figure: "7",
    target: "vi",
    symbol: "E7",
    position: 0,
};

/** Names chords by their own root, not by the chord they lead to. */
export function RootToggle({ naming }: { naming: Naming }) {
    const [namesByRoot, setNamesByRoot] = useSetting("namesByRoot");

    return (
        <TooltipProvider delayDuration={HOVER_DELAY}>
            <Tooltip>
                {/* The span keeps the toggle's own on and off state. */}
                <TooltipTrigger asChild>
                    <span>
                        <Toggle
                            variant="outline"
                            aria-label="Name chords by their own root"
                            pressed={namesByRoot}
                            onPressedChange={setNamesByRoot}
                        >
                            <Unlink />
                        </Toggle>
                    </span>
                </TooltipTrigger>
                <TooltipContent sideOffset={6} className="max-w-64">
                    <RootExplanation naming={naming} />
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

export function RootExplanation({ naming }: { naming: Naming }) {
    return (
        <>
            Names every chord by its own root, so{" "}
            <ChordLabel name={EXAMPLE} naming={naming} /> becomes{" "}
            <ChordLabel name={nameByRoot(EXAMPLE)} naming={naming} />
        </>
    );
}
