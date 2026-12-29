import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { LoadingManager, type Group } from "three";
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
  for (const img of d.images ?? []) {
    if (
      "uri" in img ||
      !Number.isInteger(img.bufferView) ||
      !["image/png", "image/jpeg"].includes(img.mimeType)
    )
      throw Error("Only embedded PNG or JPEG images are supported");
    const view = d.bufferViews?.[img.bufferView];
    if (!view || view.buffer !== 0) throw Error("Invalid image buffer");
    const start = end + 8 + (view.byteOffset ?? 0);
    const image = bytes.subarray(start, start + view.byteLength);
    if (
      !(img.mimeType === "image/png"
        ? image[0] === 137 && image[1] === 80
        : image[0] === 255 && image[1] === 216)
    )
      throw Error("Image signature mismatch");
  }
  for (const m of d.meshes)
    for (const p of m.primitives) {
      const mat = d.materials?.[p.material];
      if (
        !mat ||
        (p.mode ?? 4) !== 4 ||
        p.targets ||
        p.attributes.COLOR_0 !== undefined ||
        (mat.alphaMode ?? "OPAQUE") !== "OPAQUE"
      )
        throw Error("Expected opaque triangles with a material");
      const mr = mat.pbrMetallicRoughness;
      const maps = [
        mr?.metallicRoughnessTexture,
        mat.normalTexture,
        mat.emissiveTexture,
        mat.occlusionTexture,
      ];
      if (mat.extensions?.KHR_materials_unlit && maps.some(Boolean))
        throw Error("Unlit materials cannot carry lighting maps");
      if (mat.normalTexture && p.attributes.NORMAL === undefined)
        throw Error("Normal maps require vertex normals");
      for (const map of [...maps, mr?.baseColorTexture]) {
        if (
          map &&
          ((map.texCoord ?? 0) !== 0 ||
            p.attributes.TEXCOORD_0 === undefined ||
            !d.images?.[d.textures?.[map.index]?.source])
        )
          throw Error("Material maps need embedded images and UV0");
      }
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
      const loader = new GLTFLoader();
      const failures: string[] = [];
      loader.manager = new LoadingManager();
      loader.manager.onError = (url) => failures.push(url);
      const result = await loader.parseAsync(new Uint8Array(bytes).buffer, "");
      if (failures.length) throw Error("Texture decode failed");
      models.set(id, result.scene);
    } catch (e) {
      throw Error(file + ": " + String(e));
    }
  }
  return models;
}
