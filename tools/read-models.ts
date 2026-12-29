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
