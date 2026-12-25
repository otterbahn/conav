import { type ReactNode, useId } from "react";

import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

import { Choice } from "./Choice";
import type { Filters, Graph } from "./graph";
import { GroupExplanation } from "./GroupToggle";
import { type Naming, SYSTEMS } from "./notation";
import { useSetting } from "./preferences";
import { RootExplanation } from "./RootToggle";
import { LETTER_KEYS, type LetterKey } from "./transpose";

type Mode = Filters["mode"];

const PIECE_KEY = "piece";

export function ModeChoice(props: {
    mode: Mode;
    onChange: (mode: Mode) => void;
}) {
    return (
        <Choice<Mode>
            label="Keys"
            options={[
                { label: "All keys", value: "all" },
                { label: "Major", value: "major" },
                { label: "Minor", value: "minor" },
            ]}
            value={props.mode}
            onChange={props.onChange}
        />
    );
}

/** Picks the one chord system that the whole app uses. */
export function NamingChoice(props: {
    naming: Naming;
    isFollowing: boolean;
    onChange: (naming: Naming) => void;
}) {
    const current = SYSTEMS.find((s) => s.naming === props.naming)!;

    return (
        <div className="naming-choice">
            <Select
                value={props.naming}
                onValueChange={(naming) => props.onChange(naming as Naming)}
            >
                <SelectTrigger className="min-w-0" aria-label="Chord system">
                    <SelectValue>{current.label}</SelectValue>
                </SelectTrigger>
                <SelectContent position="popper" align="end">
                    {SYSTEMS.map(({ naming, label, about }) => (
                        <SelectItem key={naming} value={naming}>
                            <span className="system-option">
                                {label}
                                <small>{about}</small>
                            </span>
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {props.naming === "letters" && (
                <LetterKeyChoice isFollowing={props.isFollowing} />
            )}
        </div>
    );
}

/**
 * Picks the key that letters are written in. The sound stays as it is.
 * A piece being followed can also use its own keys, as its score does.
 */
function LetterKeyChoice({ isFollowing }: { isFollowing: boolean }) {
    const [letterKey, setLetterKey] = useSetting("letterKey");
    const [followsPieceKey, setFollowsPieceKey] =
        useSetting("followsPieceKey");
    const isOwn = isFollowing && followsPieceKey;

    function pick(choice: string): void {
        if (isFollowing) setFollowsPieceKey(choice === PIECE_KEY);
        if (choice !== PIECE_KEY) setLetterKey(choice as LetterKey);
    }

    return (
        <Select
            value={isOwn ? PIECE_KEY : letterKey}
            onValueChange={pick}
        >
            <SelectTrigger
                aria-label="Key for letters"
                title="Key for letters. The recordings keep their own keys."
            >
                <SelectValue>
                    {isOwn ? "in its own key" : `in ${letterKey}`}
                </SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end">
                {isFollowing && (
                    <SelectItem value={PIECE_KEY}>
                        Piece's own key
                    </SelectItem>
                )}
                {LETTER_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                        {key}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

type SettingProps = { isOn: boolean; onChange: (isOn: boolean) => void };

export function BassSetting(props: SettingProps) {
    return (
        <SwitchSetting {...props}>
            Only play clips where the lowest written note matches the chord's
            bass
        </SwitchSetting>
    );
}

export function DarkSetting(props: SettingProps) {
    return <SwitchSetting {...props}>Dark mode</SwitchSetting>;
}

export function GroupSetting(
    props: SettingProps & { names: Graph["nodes"]; naming: Naming },
) {
    const { names, naming } = props;

    return (
        <SwitchSetting isOn={props.isOn} onChange={props.onChange}>
            Group as sevenths
            <small>
                <GroupExplanation names={names} naming={naming} />
            </small>
        </SwitchSetting>
    );
}

export function RootSetting({ naming }: { naming: Naming }) {
    const [namesByRoot, setNamesByRoot] = useSetting("namesByRoot");

    return (
        <SwitchSetting isOn={namesByRoot} onChange={setNamesByRoot}>
            Name chords by their own root
            <small>
                <RootExplanation naming={naming} />
            </small>
        </SwitchSetting>
    );
}

function SwitchSetting(props: SettingProps & { children: ReactNode }) {
    const id = useId();

    return (
        <div className="switch-setting">
            <Switch
                id={id}
                checked={props.isOn}
                onCheckedChange={props.onChange}
            />
            <label htmlFor={id}>{props.children}</label>
        </div>
    );
}
