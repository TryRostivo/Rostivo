// 📖 Docs: obsidian/frontend/nocturne-scenes.md → "The entrance"

import { playPicture, type Player } from "./player";
import type { FromPicture, ToPicture } from "./timeline";

// (the project's TS lib is the page's: only what is used of the worker's scope)
const scope = self as unknown as {
  postMessage(message: FromPicture): void;
  onmessage: ((event: MessageEvent<ToPicture>) => void) | null;
};

let player: Player | null = null;

scope.onmessage = ({ data }) => {
  if (data.type === "start") {
    const g = data.canvas.getContext("2d"), sheet = new OffscreenCanvas(1, 1).getContext("2d");
    if (g && sheet) player = playPicture(g, sheet, data.view, (epoch) => scope.postMessage({ epoch }));
  } else if (data.type === "view") player?.resize(data.view);
  else player?.loaded(data.part);
};
