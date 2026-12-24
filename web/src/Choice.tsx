import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type Option<T> = { label: ReactNode; value: T };

/** A row of choices where exactly one is always on. */
export function Choice<T extends string>(props: {
    label: string;
    options: Option<T>[];
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <ToggleGroup
            type="single"
            variant="outline"
            aria-label={props.label}
            value={props.value}
            onValueChange={(value) => {
                // Pressing the current choice again reports nothing.
                if (value) props.onChange(value as T);
            }}
        >
            {props.options.map(({ label, value }) => (
                <ToggleGroupItem key={value} value={value}>
                    {label}
                </ToggleGroupItem>
            ))}
        </ToggleGroup>
    );
}
