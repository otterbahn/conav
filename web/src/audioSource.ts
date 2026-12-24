import { convertFileSrc, isTauri } from "@tauri-apps/api/core";
import { resolveResource } from "@tauri-apps/api/path";

// Where the desktop app keeps its recordings.
let folder = "";

/** Call once before playing anything. */
export async function findAudio(): Promise<void> {
    if (!isTauri()) return;

    folder = await resolveResource("audio");
}

/** Turns a piece's audio path into an address that can be played. */
export function audioSource(path: string): string {
    if (!isTauri()) return new URL(path, document.baseURI).href;

    const file = path.replace("audio/", "");

    return convertFileSrc(`${folder}/${file}`);
}
