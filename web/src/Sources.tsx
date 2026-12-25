import { useState } from "react";

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const TEXTS = [
    {
        title: "Full credits for data, scores and recordings",
        path: "licences/data.txt",
    },
    { title: "Conav's own licence (MIT)", path: "licences/conav.txt" },
    {
        title: "Third-party software and fonts",
        path: "licences/third-party.txt",
    },
];

/** Credits every source. The licences require this text and its links. */
export function Sources(props: {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
}) {
    return (
        <Dialog open={props.isOpen} onOpenChange={props.onOpenChange}>
            <DialogContent className="sources">
                <DialogHeader>
                    <DialogTitle>Sources and licences</DialogTitle>
                    <DialogDescription className="sr-only">
                        Who made the analyses and recordings
                    </DialogDescription>
                </DialogHeader>
                <Credits />
                {TEXTS.map((text) => (
                    <LicenceText key={text.path} {...text} />
                ))}
            </DialogContent>
        </Dialog>
    );
}

/** Loads a long text only once its heading is opened. */
function LicenceText(props: { title: string; path: string }) {
    const [text, setText] = useState("");

    async function load() {
        if (text) return;

        const response = await fetch(props.path);
        const body = response.ok
            ? await response.text()
            : "This text could not be loaded.";
        setText(body);
    }

    return (
        <details className="licence" onToggle={() => void load()}>
            <summary>{props.title}</summary>
            <pre>{text}</pre>
        </details>
    );
}

function Credits() {
    return (
        <div className="credits">
            <p>
                Bach: played by Kimiko Ishizaka (public domain). Analyses
                by Mark Gotham and colleagues,{" "}
                <a href="https://github.com/MarkGotham/When-in-Rome">
                    When in Rome
                </a>{" "}
                (CC BY-SA 4.0).
            </p>
            <p>
                Beethoven, Chopin, Liszt, Grieg, Debussy, Medtner and
                Rachmaninoff: analyses from the{" "}
                <a href="https://github.com/DCMLab">DCML corpora</a> by
                Johannes Hentschel, Yannis Rammos, Markus Neuwirth and
                Martin Rohrmeier (CC BY-NC-SA 4.0).
            </p>
            <p>
                Scores come from the same two collections, without their
                chord symbols. They are drawn by{" "}
                <a href="https://www.verovio.org">Verovio</a> (LGPL 3.0).
            </p>
            <p>
                Chopin and Grieg played by Alessandro Deljavan, and
                Debussy by Jacopo Salvatori, for{" "}
                <a href="https://archive.org/details/jamendo-175047">
                    OnClassical
                </a>{" "}
                (CC BY-NC-SA 3.0). Liszt played by{" "}
                <a href="https://archive.org/details/AOC24R">
                    Roberto Poli
                </a>{" "}
                (CC BY-SA 3.0). Medtner, Rachmaninoff and most Beethoven
                recordings from{" "}
                <a href="https://magenta.tensorflow.org/datasets/maestro">
                    MAESTRO
                </a>{" "}
                (CC BY-NC-SA 4.0). Beethoven's Nos. 1 to 3 played by
                Maurizio Zaccaria, and Nos. 19 and 20 also from OnClassical
                (CC BY-NC-SA 3.0). Nos. 5 and 6 played by Daniel Veesey (No.
                5 public domain, No. 6 CC BY-NC-SA 3.0 US).
            </p>
            <p>
                Pop: recordings and chord labels from the{" "}
                <a href="https://github.com/rwc-music/rwc-annotations">
                    RWC Music Database
                </a>{" "}
                (CC BY-NC 4.0). The chords were labelled by hand. The keys
                were worked out from them by software, and only songs where
                the transcribed score gives the same key are included.
            </p>
            <p>
                Most of this material is for non-commercial use only.
                Recordings were cut and re-encoded, scores converted and
                stripped of their chord symbols and titles, and chords
                retimed and renamed.
            </p>
            <p>Conav's own code is MIT licensed. The rest is not.</p>
        </div>
    );
}
