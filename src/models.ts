import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Group } from "three";
import type { Game } from "./core";

// Reject secondary requests and unsupported content before invoking either loader.
export function inspect(bytes: Uint8Array) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u = (i: number) => v.getUint32(i, true);
  if (
    bytes.length < 28 ||
    u(0) !== 0x46546c67 ||
    u(4) !== 2 ||
    u(8) !== bytes.length ||
    u(16) !== 0x4e4f534a ||
    u(12) > bytes.length - 28
  )
    throw Error("Invalid GLB header");
  const end = 20 + u(12);
  if (u(end + 4) !== 0x004e4942 || end + 8 + u(end) !== bytes.length)
    throw Error("Expected embedded BIN");
  const d = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end)));
  if (
    d.buffers?.length !== 1 ||
    "uri" in d.buffers[0] ||
    d.images ||
    d.textures ||
    d.skins ||
    d.animations ||
    d.cameras ||
    d.scenes?.length !== 1 ||
    !d.meshes?.length
  )
    throw Error("Expected self-contained static GLB with one scene");
  JSON.stringify(d, (key, value) => {
    if (
      key === "extensions" &&
      Object.keys(value).some((k) => k !== "KHR_materials_unlit")
    )
      throw Error("Unsupported GLB extension");
    return value;
  });
  for (const m of d.meshes)
    for (const p of m.primitives) {
      const mat = d.materials?.[p.material];
      if (
        (p.mode ?? 4) !== 4 ||
        p.targets ||
        p.attributes.COLOR_0 !== undefined ||
        !mat?.extensions?.KHR_materials_unlit ||
        (mat.alphaMode ?? "OPAQUE") !== "OPAQUE"
      )
        throw Error("Expected opaque unlit triangles");
    }
}
export async function loadModels(
  game: Game,
  read: (file: string) => Promise<Uint8Array>,
) {
  const models = new Map<string, Group>();
  for (const [id, { file }] of Object.entries(game.models ?? {})) {
    try {
      const bytes = await read(file);
      inspect(bytes);
      const result = await new GLTFLoader().parseAsync(
        new Uint8Array(bytes).buffer,
        "",
      );
      models.set(id, result.scene);
    } catch (e) {
      throw Error(file + ": " + String(e));
    }
  }
  return models;
}
