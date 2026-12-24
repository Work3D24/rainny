import { storage } from "./storage.js";

const BUTTON_SELECTOR = ".music-button";
const FADE_IN = 0.25;
const FADE_OUT = 0.08;
const FIRST_TOUCH_EVENTS = ["pointerup", "keydown"];

export class MusicPlayer {
  #context = null;
  #gain = null;
  #source = null;
  #track = null;
  #wanted = false;
  #request = 0;
  #remember;

  constructor({ startOnFirstTouch, remember }) {
    this.#remember = remember;
    document.addEventListener("click", (event) => this.#handleClick(event));
    document.addEventListener(
      "visibilitychange",
      () => this.#handleVisibility(),
    );
    if (startOnFirstTouch) this.#waitForFirstTouch();
  }

  get #button() {
    return document.querySelector(BUTTON_SELECTOR);
  }

  get #volume() {
    const percent = Number(this.#button?.dataset.volume ?? 0);
    return (percent / 100) ** 1.6;
  }

  async play() {
    const button = this.#button;
    if (!button || this.#wanted) return;

    const request = ++this.#request;
    this.#wanted = true;

    try {
      this.#context ??=
        new (window.AudioContext ?? window.webkitAudioContext)();
      const resumed = this.#context.resume();
      await this.#loadTrack(button.dataset.src);
      await resumed;
      if (request !== this.#request) return;
      this.#start();
    } catch (error) {
      if (request === this.#request) this.#wanted = false;
      console.warn("Music could not start", error);
    }
    this.#render();
  }

  stop() {
    this.#request++;
    this.#wanted = false;

    if (this.#source) {
      const now = this.#context.currentTime;
      this.#gain.gain.setTargetAtTime(0, now, FADE_OUT);
      this.#source.stop(now + FADE_OUT * 5);
      this.#source = null;
    }
    this.#render();
  }

  refresh() {
    if (this.#source) {
      if (this.#button?.dataset.src !== this.#track.src) {
        this.stop();
        return;
      }
      this.#gain.gain.setTargetAtTime(
        this.#volume,
        this.#context.currentTime,
        0.05,
      );
    }
    this.#render();
  }

  async #loadTrack(src) {
    if (this.#track?.src === src) return;
    const response = await fetch(src);
    if (!response.ok) throw new Error(`Music failed to load (${response.status})`);
    const data = await response.arrayBuffer();
    this.#track = { src, buffer: await this.#context.decodeAudioData(data) };
  }

  #start() {
    const context = this.#context;
    this.#gain = context.createGain();
    this.#gain.gain.value = 0;
    this.#gain.connect(context.destination);

    this.#source = context.createBufferSource();
    this.#source.buffer = this.#track.buffer;
    this.#source.loop = true;
    this.#source.connect(this.#gain);
    this.#source.start();

    this.#gain.gain.setTargetAtTime(this.#volume, context.currentTime, FADE_IN);
  }

  #render() {
    const button = this.#button;
    if (!button) return;
    const playing = this.#wanted && this.#source !== null;
    button.setAttribute("aria-pressed", String(playing));
    button.setAttribute("aria-label", playing ? "Pause music" : "Play music");
  }

  #handleClick(event) {
    if (!event.target.closest(BUTTON_SELECTOR)) return;
    const turnOn = !this.#wanted;
    if (this.#remember) {
      storage.set(this.#button.dataset.storageKey, turnOn ? "on" : "off");
    }
    if (turnOn) this.play();
    else this.stop();
  }

  #handleVisibility() {
    if (!this.#context) return;
    if (document.hidden) this.#context.suspend();
    else if (this.#wanted) this.#context.resume();
  }

  #waitForFirstTouch() {
    const handle = (event) => {
      if (event.key === "Escape") return;
      for (const type of FIRST_TOUCH_EVENTS) {
        document.removeEventListener(type, handle, true);
      }
      if (event.target.closest?.(BUTTON_SELECTOR)) return;

      const button = this.#button;
      const turnedOff = storage.get(button?.dataset.storageKey) === "off";
      if (button?.dataset.autoplay === "true" && !turnedOff) this.play();
    };
    for (const type of FIRST_TOUCH_EVENTS) {
      document.addEventListener(type, handle, true);
    }
  }
}
