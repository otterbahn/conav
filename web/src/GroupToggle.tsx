import { Combine, LoaderCircle } from "lucide-react";

import { Toggle } from "@/components/ui/toggle";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";

import { ChordLabel } from "./ChordLabel";
import type { ChordName, Graph } from "./graph";
import type { Naming } from "./notation";

const HOVER_DELAY = 300;

// A simple chord, and the seventh that it is shown as.
const SIMPLE = "2:m:2";
const SEVENTH = "2:mm7:2";

type Props = {
    names: Graph["nodes"];
    naming: Naming;
    isGrouped: boolean;
    /** Whether the map is still being redrawn. */
    isPending: boolean;
    onGrouped: (isOn: boolean) => void;
};

/** Shows simple chords as their fuller sevenths. */
export function GroupToggle(props: Props) {
    const { names, naming, isGrouped, isPending } = props;

    return (
        <TooltipProvider delayDuration={HOVER_DELAY}>
            <Tooltip>
                {/* The span keeps the toggle's own on and off state. */}
                <TooltipTrigger asChild>
                    <span className="group-toggle">
                        <Toggle
                            variant="outline"
                            aria-label="Group as sevenths"
                            aria-busy={isPending}
                            pressed={isGrouped !== isPending}
                            onPressedChange={props.onGrouped}
                        >
                            {isPending ? (
                                <LoaderCircle className="animate-spin" />
                            ) : (
                                <Combine />
                            )}
                            <span className="roomy-only">
                                Group as sevenths
                            </span>
                        </Toggle>
                    </span>
                </TooltipTrigger>
                <TooltipContent sideOffset={6} className="max-w-64">
                    <GroupExplanation names={names} naming={naming} />
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

export function GroupExplanation(props: {
    names: Record<string, ChordName>;
    naming: Naming;
}) {
    const { names, naming } = props;
    const seventh = <ChordLabel name={names[SEVENTH]} naming={naming} />;

    return (
        <>
            Shows simple chords as their richer sevenths, so{" "}
            <ChordLabel name={names[SIMPLE]} naming={naming} /> joins {seventh}
        </>
    );
}
