import { MusicPlayer } from "./music-player.js";
import { createViewer } from "./viewer.js";

const mode = document.documentElement.dataset.mode ?? "live";
const autoStart = mode !== "edit";
const remember = mode === "live";

const viewer = createViewer(document.querySelector("model-viewer"));
const music = new MusicPlayer({ startOnFirstTouch: autoStart, remember });

if (mode !== "live") window.mascotSite = { viewer, music };
