import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command";

import { composersOf, type Filters, type Graph, type Piece } from "./graph";
import { matchPiece } from "./search";

/** Finds a piece by any words from its composer, work or title. */
export function PiecePicker(props: {
    graph: Graph;
    filters: Filters;
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    onPick: (piece: Piece) => void;
}) {
    const { graph } = props;
    const chosen = props.filters.composers;

    // The composer being browsed comes first.
    const composers = composersOf(graph).sort(
        (a, b) => Number(chosen.includes(b)) - Number(chosen.includes(a)),
    );

    return (
        <CommandDialog
            className="top-[10%] translate-y-0 sm:max-w-2xl"
            title="Follow a piece"
            description="Choose a recording to play from the start"
            filter={(_, query, words = []) =>
                matchPiece(words.join(" "), query)
            }
            open={props.isOpen}
            onOpenChange={props.onOpenChange}
        >
            <CommandInput
                placeholder="Try “mazurka a minor” or “op 31 no 2”"
            />
            <CommandList className="max-h-[60dvh]">
                <CommandEmpty>No piece matches those words.</CommandEmpty>
                {composers.map((composer) => (
                    <CommandGroup key={composer} heading={composer}>
                        {graph.pieces
                            .filter((piece) => piece.composer === composer)
                            .map((piece) => (
                                <PieceItem
                                    key={piece.id}
                                    piece={piece}
                                    onPick={props.onPick}
                                />
                            ))}
                    </CommandGroup>
                ))}
            </CommandList>
        </CommandDialog>
    );
}

function PieceItem(props: {
    piece: Piece;
    onPick: (piece: Piece) => void;
}) {
    const { piece } = props;

    return (
        <CommandItem
            value={piece.id}
            keywords={[piece.composer, piece.work, piece.title]}
            onSelect={() => props.onPick(piece)}
        >
            <span className="swatch" data-composer={piece.composer} />
            {piece.title}
        </CommandItem>
    );
}
