import { Sparkles } from "lucide-react";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import { LOOKS, type MotionLook } from "./look";
import { useSetting } from "./preferences";

/** Picks how the way from one chord to the next looks. */
export function MotionPicker() {
    const [look, setLook] = useSetting("motion");

    return (
        <div className="motion-picker">
            <Select
                value={look}
                onValueChange={(value) => setLook(value as MotionLook)}
            >
                <SelectTrigger aria-label="Motion" title="Motion">
                    <Sparkles />
                    <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                    {LOOKS.map(({ value, label }) => (
                        <SelectItem key={value} value={value}>
                            {label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}
