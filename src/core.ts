import { expand, session, type Gameplay } from "./play";
import Ajv from "ajv";
import schema from "../schemas/game.json";
export type Vec = [number, number, number];
type Light = { color: string; intensity: number; shadows: boolean };
export type Game = {
  version: "1.0.0" | "1.1.0" | "1.2.0" | "1.3.0";
  gameplay?: Gameplay;
  environment?: {
    ambient: string;
    intensity: number;
    exposure: number;
    toneMapping: "linear" | "aces";
  };
  models?: Record<string, { file: string; license: string; credit: string }>;
  id: string;
  materials: Record<
    string,
    | string
    | { color: string; metallic: number; roughness: number; emissive: string }
  >;
  entities: {
    id: string;
    position: Vec;
    rotation: Vec;
    components:
      | { Model: { asset: string } }
      | { Box: { size: Vec; material: string } }
      | { PointLight: Light & { range: number } }
      | { DirectionalLight: Light }
      | { SpotLight: Light & { range: number; angle: number } }
      | { Camera: { fov: number } };
  }[];
};
const validate = new Ajv({
  allErrors: true,
  ownProperties: true,
}).compile<Game>(schema);
export function parse(input: unknown) {
  if (!validate(input)) throw Error(JSON.stringify(validate.errors, null, 2));
  if (input.version === "1.0.0" && input.models)
    throw Error("Models require 1.1.0");
  if (
    input.version !== "1.2.0" &&
    input.version !== "1.3.0" &&
    (input.environment ||
      Object.values(input.materials).some((m) => typeof m !== "string") ||
      input.entities.some((e) =>
        Object.keys(e.components)[0].endsWith("Light"),
      ))
  )
    throw Error("Lighting requires 1.2.0");
  const game = expand(input);
  if (!validate(game)) throw Error(JSON.stringify(validate.errors));
  const ids = new Set<string>();
  let cameras = 0;
  for (const { id, components: c } of game.entities) {
    if (ids.has(id)) throw Error("Duplicate ID " + id);
    ids.add(id);
    if ("Camera" in c) cameras++;
    else if ("Model" in c) {
      if (!Object.hasOwn(input.models ?? {}, c.Model.asset))
        throw Error("Unknown asset for " + id);
    } else if ("Box" in c && !Object.hasOwn(input.materials, c.Box.material))
      throw Error("Missing material for " + id);
  }
  if (cameras !== 1) throw Error("Expected exactly one camera");
  if (game.gameplay) session(game);
  return game;
}
