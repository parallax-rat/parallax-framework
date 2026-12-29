import { PNG } from "pngjs";
import jpeg from "jpeg-js";
// GLTFLoader uses these browser APIs even during a geometry-only Node audit.
if (typeof globalThis.createImageBitmap === "undefined") {
  Object.assign(globalThis, {
    self: globalThis,
    createImageBitmap: async (blob: Blob) => {
      const bytes = Buffer.from(await blob.arrayBuffer());
      const decoded =
        blob.type === "image/png"
          ? PNG.sync.read(bytes)
          : jpeg.decode(bytes, { maxMemoryUsageInMB: 256 });
      return {
        width: decoded.width,
        height: decoded.height,
        data: decoded.data,
        close() {},
      };
    },
  });
}
import { readFile, lstat } from "node:fs/promises";
import { loadModels, inspect } from "../src/models";
import type { Game } from "../src/core";
import { validateBytes } from "gltf-validator";
export function readModels(game: Game, bytes = new Map<string, Uint8Array>()) {
  return loadModels(game, async (file) => {
    const path = "game/models/" + file;
    if (
      !(await lstat("game/models")).isDirectory() ||
      !(await lstat(path)).isFile()
    )
      throw Error("Expected a regular model file");
    const data = await readFile(path);
    inspect(data);
    const { issues } = await validateBytes(data);
    if (issues.numErrors) throw Error(JSON.stringify(issues.messages));
    bytes.set(file, data);
    return data;
  });
}
