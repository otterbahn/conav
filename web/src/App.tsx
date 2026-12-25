import { ArrowLeft, ListMusic } from "lucide-react";
import {
    type ReactNode,
    useEffect,
    useMemo,
    useState,
    useTransition,
} from "react";

import { Button } from "@/components/ui/button";
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer";

import { Choice } from "./Choice";
import { ChordMap } from "./ChordMap";
import { FollowView } from "./FollowView";
import { formatCount, formatPlace } from "./format";
import {
    type Change,
    composersOf,
    type Edge,
    filterGraph,
    type Filters,
    type Graph,
    orderClips,
    type Piece,
    pieceOf,
} from "./graph";
import {
    groupGraph,
    type Grouping,
    groupSevenths,
} from "./grouping";
import { Header } from "./Header";
import { loadTypeface } from "./labelSize";
import { MotionPicker } from "./MotionPicker";
import { nameAllByRoot } from "./ownRoots";
import { Panel } from "./Panel";
import { PiecePicker } from "./PiecePicker";
import { PlayerBar } from "./PlayerBar";
import { getSetting, saveSetting, useSetting } from "./preferences";
import { ScoreExcerpt } from "./ScoreExcerpt";
import { Sources } from "./Sources";
import { useIsDark } from "./theme";
import { transposeNames } from "./transpose";
import { usePlayer } from "./usePlayer";
import { useIsWide } from "./useScreen";

const SIZES = { common: 40, more: 80, all: Infinity };

// How many moves show before the rest are asked for.
const MOVE_LIMIT = { wide: 12, narrow: 8 };

const NO_GROUPING: Grouping = new Map();

type MapSize = keyof typeof SIZES;
type Following = { piece: Piece; startAt: number };

async function loadGraph(): Promise<Graph> {
    const response = await fetch("graph.json");

    if (!response.ok) throw new Error(response.statusText);

    const graph: Graph = await response.json();

    for (const [id, name] of Object.entries(graph.nodes)) name.id = id;

    return graph;
}

export function App() {
    const [graph, setGraph] = useState<Graph | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        Promise.all([loadGraph(), loadTypeface()])
            .then(([loaded]) => setGraph(loaded))
            .catch(() => setError("The chord data did not load."));
    }, []);

    if (error) {
        return (
            <p className="notice" role="alert">
                {error} Run pipeline/build.py, then reload this page.
            </p>
        );
    }

    if (!graph) {
        return (
            <p className="notice" role="status">
                Loading chords…
            </p>
        );
    }

    return <Navigator graph={graph} />;
}

function Navigator({ graph: loaded }: { graph: Graph }) {
    const [letterKey] = useSetting("letterKey");

    const [namesByRoot] = useSetting("namesByRoot");

    // Only names change here; the music and its data do not.
    const named = useMemo(
        () =>
            namesByRoot
                ? { ...loaded, nodes: nameAllByRoot(loaded.nodes) }
                : loaded,
        [loaded, namesByRoot],
    );
    const graph = useMemo(
        () => ({
            ...named,
            nodes: transposeNames(named.nodes, letterKey),
        }),
        [named, letterKey],
    );
    const [isGrouped, setIsGrouped] = useState(() =>
        getSetting("groupsAsSevenths"),
    );
    const [isRegrouping, startRegrouping] = useTransition();
    const sevenths = useMemo(() => groupSevenths(loaded), [loaded]);
    const grouping = isGrouped ? sevenths : NO_GROUPING;

    // This stays out of props. React's development tools compare every
    // change in them, which froze the page for over a second.
    const shown = useMemo(
        () => (isGrouped ? groupGraph(loaded, sevenths) : loaded),
        [loaded, isGrouped, sevenths],
    );
    const composers = useMemo(() => composersOf(loaded), [loaded]);
    const [filters, setFilters] = useState<Filters>({
        composers,
        mode: "all",
    });
    const [naming, setNaming] = useSetting("chordSystem");
    const [mapSize, setMapSize] = useState<MapSize>("common");
    const [onlyHeardBass, setOnlyHeardBass] =
        useSetting("onlyHeardBass");
    const [selected, setSelected] = useState<string | null>(null);
    const [activeKey, setActiveKey] = useState<string | null>(null);
    const [showsAllMoves, setShowsAllMoves] = useState(false);
    const [areMovesOpen, setAreMovesOpen] = useState(false);
    const [areSourcesOpen, setAreSourcesOpen] = useState(false);
    const [following, setFollowing] = useState<Following | null>(null);
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [isDark, setIsDark] = useIsDark();
    const isWide = useIsWide();

    // Playback waits until the new clip list has rendered.
    const [playRequest, setPlayRequest] = useState(0);

    const filtered = useMemo(
        () => filterGraph(shown, filters),
        [shown, filters],
    );
    const moves = useMemo(
        () => filtered.edges.filter((edge) => edge.from === selected),
        [filtered, selected],
    );
    const active = filtered.edges.find((e) => e.key === activeKey) ?? null;
    const clips = useMemo(
        () => (active ? orderClips(active.changes, onlyHeardBass) : []),
        [active, onlyHeardBass],
    );
    const player = usePlayer(clips, graph.pieces);

    useEffect(() => {
        if (playRequest > 0) player.play(0);
    }, [playRequest]);

    function select(node: string | null): void {
        player.stop();
        setSelected(node);
        setActiveKey(null);
        setShowsAllMoves(false);
    }

    function playEdge(edge: Edge): void {
        player.stop();

        // The full list stays open while its moves are tried in turn.
        if (edge.from !== selected) setShowsAllMoves(false);

        setSelected(edge.from);
        setActiveKey(edge.key);
        setAreMovesOpen(false);
        setPlayRequest((request) => request + 1);
    }

    function follow(piece: Piece, startAt: number): void {
        player.stop();
        setIsPickerOpen(false);
        setFollowing({ piece, startAt });
    }

    function changeFilters(next: Filters): void {
        player.stop();
        setFollowing(null);
        setFilters(next);
    }

    function changeGrouping(isOn: boolean): void {
        player.stop();
        saveSetting("groupsAsSevenths", isOn);

        // The page stays awake while the new map is worked out.
        startRegrouping(() => {
            setIsGrouped(isOn);
            setActiveKey(null);

            // A selected triad gives way to its seventh.
            if (isOn && selected) {
                setSelected(sevenths.get(selected) ?? selected);
            }
        });
    }

    function changeHeardBass(isOn: boolean): void {
        player.stop();
        setOnlyHeardBass(isOn);
    }

    function playEveryBass(): void {
        changeHeardBass(false);
        setPlayRequest((request) => request + 1);
    }

    const { clip } = player;

    // Lines take the colour of whoever wrote the music now playing.
    const onlyComposer =
        filters.composers.length === 1 ? filters.composers[0] : undefined;
    const composer = clip
        ? pieceOf(graph, clip.piece).composer
        : onlyComposer;
    let sounding: string | null = null;
    let played: string | null = null;

    if (active && player.isPlaying) {
        if (player.moment === "first") {
            sounding = active.from;
            played = clip?.played?.from ?? sounding;
        }

        if (player.moment === "second") {
            sounding = active.to;
            played = clip?.played?.to ?? sounding;
        }
    }

    const example = clips[player.index];
    const score = example?.score && example.bars && (
        <ClipScore
            piece={pieceOf(graph, example.piece)}
            clip={example}
            score={example.score}
            bars={example.bars}
            isWide={isWide}
        />
    );

    const moveLimit = isWide ? MOVE_LIMIT.wide : MOVE_LIMIT.narrow;
    const panel = (
        <Panel
            graph={graph}
            filtered={filtered}
            naming={naming}
            selected={selected}
            active={active}
            moves={moves}
            moveLimit={moveLimit}
            showsAllMoves={showsAllMoves}
            onlyHeardBass={onlyHeardBass}
            isFiltered={
                filters.mode !== "all" ||
                filters.composers.length < composers.length
            }
            onShowAllMoves={setShowsAllMoves}
            onPlay={playEdge}
            onHeardBass={changeHeardBass}
            onSources={() => {
                setAreMovesOpen(false);
                setAreSourcesOpen(true);
            }}
        />
    );

    return (
        <div className="app">
            <Header
                composers={composers}
                filters={filters}
                naming={naming}
                isFollowing={following !== null}
                isDark={isDark}
                isWide={isWide}
                onlyHeardBass={onlyHeardBass}
                onFilters={changeFilters}
                onNaming={setNaming}
                names={graph.nodes}
                isGrouped={isGrouped}
                isRegrouping={isRegrouping}
                onGrouped={changeGrouping}
                onDark={setIsDark}
                onHeardBass={changeHeardBass}
                onSources={() => setAreSourcesOpen(true)}
                onFollow={() => setIsPickerOpen(true)}
            />

            {following ? (
                <FollowView
                    key={`${following.piece.id} ${following.startAt}`}
                    graph={named}
                    piece={following.piece}
                    startAt={following.startAt}
                    grouping={grouping}
                    naming={naming}
                    isWide={isWide}
                    onExit={() => setFollowing(null)}
                />
            ) : (
                <>
                    <main className="stage">
                        <div className="stage-bar">
                            {selected ? (
                                <MoveControls
                                    count={moves.length}
                                    limit={moveLimit}
                                    isWide={isWide}
                                    showsAll={showsAllMoves}
                                    onShowAll={setShowsAllMoves}
                                    onBack={() => select(null)}
                                />
                            ) : (
                                <SizeControls
                                    mapSize={mapSize}
                                    chordCount={filtered.counts.size}
                                    onMapSize={setMapSize}
                                />
                            )}

                            {isWide && <MotionPicker />}
                            {!isWide && (
                                <MovesDrawer
                                    isOpen={areMovesOpen}
                                    onOpenChange={setAreMovesOpen}
                                >
                                    {panel}
                                </MovesDrawer>
                            )}
                        </div>

                        {!isWide && score}
                        <ChordMap
                            graph={graph}
                            filtered={filtered}
                            naming={naming}
                            visibleCount={SIZES[mapSize]}
                            selected={selected}
                            active={active}
                            sounding={sounding}
                            played={played}
                            player={player}
                            composer={composer}
                            tintsEveryLine={onlyComposer !== undefined}
                            moves={moves}
                            moveLimit={moveLimit}
                            showsAllMoves={showsAllMoves}
                            onSelect={select}
                            onPlay={playEdge}
                        />
                    </main>

                    {isWide && (
                        <aside aria-label="Moves">
                            {score}
                            <div className="side-scroll">{panel}</div>
                        </aside>
                    )}

                    <PlayerBar
                        graph={graph}
                        naming={naming}
                        active={active}
                        clips={clips}
                        player={player}
                        onSelect={select}
                        onEveryBass={playEveryBass}
                        onFollow={(clip) =>
                            follow(
                                pieceOf(graph, clip.piece),
                                clip.start,
                            )
                        }
                    />
                </>
            )}

            <PiecePicker
                graph={graph}
                filters={filters}
                isOpen={isPickerOpen}
                onOpenChange={setIsPickerOpen}
                onPick={(piece) => follow(piece, 0)}
            />

            <Sources
                isOpen={areSourcesOpen}
                onOpenChange={setAreSourcesOpen}
            />
        </div>
    );
}

function ClipScore(props: {
    piece: Piece;
    clip: Change;
    score: string;
    bars: [number, number];
    isWide: boolean;
}) {
    const { piece, clip, score } = props;
    const [first, last] = props.bars;

    return (
        <ScoreExcerpt
            bars={{ score, first, last }}
            title={`${piece.composer}, ${piece.title}`}
            place={formatPlace(piece.composer, clip.section, clip.measure)}
            isWide={props.isWide}
        />
    );
}

function SizeControls(props: {
    mapSize: MapSize;
    chordCount: number;
    onMapSize: (size: MapSize) => void;
}) {
    return (
        <Choice<MapSize>
            label="Chords on the map"
            options={[
                { label: "Common", value: "common" },
                { label: "More", value: "more" },
                {
                    label: `All ${formatCount(props.chordCount)}`,
                    value: "all",
                },
            ]}
            value={props.mapSize}
            onChange={props.onMapSize}
        />
    );
}

function MoveControls(props: {
    count: number;
    limit: number;
    isWide: boolean;
    showsAll: boolean;
    onShowAll: (isOn: boolean) => void;
    onBack: () => void;
}) {
    const { count, limit, showsAll } = props;

    return (
        <>
            <Button
                variant="outline"
                aria-label="All chords"
                onClick={props.onBack}
            >
                <ArrowLeft />
                {props.isWide && "All chords"}
            </Button>
            {count > limit && (
                <Choice
                    label="Moves on the map"
                    options={[
                        { label: "Strongest", value: "strongest" },
                        { label: `All ${formatCount(count)}`, value: "all" },
                    ]}
                    value={showsAll ? "all" : "strongest"}
                    onChange={(value) => props.onShowAll(value === "all")}
                />
            )}
        </>
    );
}

function MovesDrawer(props: {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    children: ReactNode;
}) {
    return (
        <Drawer open={props.isOpen} onOpenChange={props.onOpenChange}>
            <DrawerTrigger asChild>
                <Button className="moves-button" variant="outline">
                    <ListMusic />
                    Moves
                </Button>
            </DrawerTrigger>
            <DrawerContent className="moves-drawer">
                <DrawerTitle className="sr-only">Moves</DrawerTitle>
                <DrawerDescription className="sr-only">
                    Moves to play, strongest first
                </DrawerDescription>
                {props.children}
            </DrawerContent>
        </Drawer>
    );
}
