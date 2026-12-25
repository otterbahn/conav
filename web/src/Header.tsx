import {
    Moon,
    Route,
    SlidersHorizontal,
    Sun,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

import type { Filters, Graph } from "./graph";
import { GroupToggle } from "./GroupToggle";
import logo from "./logo/conav-logo.svg";
import darkLogo from "./logo/conav-logo-dark.svg";
import mark from "./logo/conav-mark.svg";
import darkMark from "./logo/conav-mark-dark.svg";
import { MotionPicker } from "./MotionPicker";
import type { Naming } from "./notation";
import { RootToggle } from "./RootToggle";
import {
    BassSetting,
    DarkSetting,
    GroupSetting,
    ModeChoice,
    NamingChoice,
    RootSetting,
} from "./Settings";

const EVERYONE = "everyone";

type Props = {
    composers: string[];
    filters: Filters;
    naming: Naming;
    isFollowing: boolean;
    isDark: boolean;
    isWide: boolean;
    onlyHeardBass: boolean;
    onFilters: (filters: Filters) => void;
    onNaming: (naming: Naming) => void;
    names: Graph["nodes"];
    isGrouped: boolean;
    isRegrouping: boolean;
    onGrouped: (isOn: boolean) => void;
    onDark: (isDark: boolean) => void;
    onHeardBass: (isOn: boolean) => void;
    onSources: () => void;
    onFollow: () => void;
};

export function Header(props: Props) {
    const { filters, isDark } = props;

    return (
        <header className="header">
            <h1>
                <Logo {...props} />
            </h1>
            <ComposerSelect {...props} />
            <Button
                variant="outline"
                size={props.isWide ? "default" : "icon-lg"}
                aria-label="Follow a piece"
                onClick={props.onFollow}
            >
                <Route />
                {props.isWide && (
                    <span className="roomy-only">Follow a piece</span>
                )}
            </Button>

            {props.isWide ? (
                <>
                    <ModeChoice
                        mode={filters.mode}
                        onChange={(mode) =>
                            props.onFilters({ ...filters, mode })
                        }
                    />
                    <div className="header-end">
                        <GroupToggle
                            names={props.names}
                            naming={props.naming}
                            isGrouped={props.isGrouped}
                            isPending={props.isRegrouping}
                            onGrouped={props.onGrouped}
                        />
                        <NamingChoice
                            naming={props.naming}
                            isFollowing={props.isFollowing}
                            onChange={props.onNaming}
                        />
                        {props.naming !== "letters" && (
                            <RootToggle naming={props.naming} />
                        )}
                        <Button
                            variant="outline"
                            size="icon"
                            title={isDark ? "Use light mode" : "Use dark mode"}
                            aria-label="Dark mode"
                            aria-pressed={isDark}
                            onClick={() => props.onDark(!isDark)}
                        >
                            {isDark ? <Moon /> : <Sun />}
                        </Button>
                    </div>
                </>
            ) : (
                <SettingsDrawer {...props} />
            )}
        </header>
    );
}

/** A phone's header has room for the shield but not the name. */
function Logo({ isDark, isWide }: Props) {
    const full = isDark ? darkLogo : logo;
    const small = isDark ? darkMark : mark;

    return <img src={isWide ? full : small} alt="Conav" />;
}

function ComposerSelect(props: Props) {
    const { composers, filters } = props;
    const isEveryone = filters.composers.length === composers.length;

    return (
        <Select
            value={isEveryone ? EVERYONE : filters.composers[0]}
            onValueChange={(name) =>
                props.onFilters({
                    ...filters,
                    composers: name === EVERYONE ? composers : [name],
                })
            }
        >
            <SelectTrigger 
                className="w-44 min-w-0 shrink"
                aria-label="Music by"
            >
                <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
                <SelectItem value={EVERYONE}>Everyone</SelectItem>
                {composers.map((name) => (
                    <SelectItem key={name} value={name}>
                        <span className="swatch" data-composer={name} />
                        {name}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** Holds the settings that have no room in a phone's header. */
function SettingsDrawer(props: Props) {
    const { filters } = props;
    const [isOpen, setIsOpen] = useState(false);

    return (
        <Drawer open={isOpen} onOpenChange={setIsOpen}>
            <DrawerTrigger asChild>
                <Button
                    className="header-end"
                    variant="outline"
                    size="icon-lg"
                    aria-label="Settings"
                >
                    <SlidersHorizontal />
                </Button>
            </DrawerTrigger>
            <DrawerContent>
                <DrawerHeader>
                    <DrawerTitle>Settings</DrawerTitle>
                    <DrawerDescription className="sr-only">
                        Keys, chord names, playback and appearance
                    </DrawerDescription>
                </DrawerHeader>
                <div className="settings">
                    <h3>Keys</h3>
                    <ModeChoice
                        mode={filters.mode}
                        onChange={(mode) =>
                            props.onFilters({ ...filters, mode })
                        }
                    />
                    <h3>Chord system</h3>
                    <NamingChoice
                        naming={props.naming}
                        isFollowing={props.isFollowing}
                        onChange={props.onNaming}
                    />
                    {props.naming !== "letters" && (
                        <RootSetting naming={props.naming} />
                    )}
                    <GroupSetting
                        names={props.names}
                        naming={props.naming}
                        isOn={props.isGrouped !== props.isRegrouping}
                        onChange={props.onGrouped}
                    />
                    <h3>Appearance</h3>
                    <DarkSetting
                        isOn={props.isDark}
                        onChange={props.onDark}
                    />
                    <h3>Motion</h3>
                    <MotionPicker />
                    <h3>Playback</h3>
                    <BassSetting
                        isOn={props.onlyHeardBass}
                        onChange={props.onHeardBass}
                    />
                    <Button
                        variant="link"
                        onClick={() => {
                            setIsOpen(false);
                            props.onSources();
                        }}
                    >
                        Sources and licences
                    </Button>
                </div>
            </DrawerContent>
        </Drawer>
    );
}
