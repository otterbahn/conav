import "./styles.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { findAudio } from "./audioSource";

function show(): void {
    createRoot(document.getElementById("root")!).render(
        <StrictMode>
            <App />
        </StrictMode>,
    );
}

// The app still opens if the recordings are missing.
findAudio().finally(show);
