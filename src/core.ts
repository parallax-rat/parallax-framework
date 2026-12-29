import Ajv from "ajv";
import schema from "../schemas/game.json";
export type Vec = [number, number, number];
export type Game = {
  version: "1.0.0" | "1.1.0";
  models?: Record<string, { file: string; license: string; credit: string }>;
  id: string;
  materials: Record<string, string>;
  entities: {
    id: string;
    position: Vec;
    rotation: Vec;
    components:
      | { Model: { asset: string } }
      | { Box: { size: Vec; material: string } }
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
  const ids = new Set<string>();
  let cameras = 0;
  for (const { id, components: c } of input.entities) {
    if (ids.has(id)) throw Error("Duplicate ID " + id);
    ids.add(id);
    if ("Camera" in c) cameras++;
    else if ("Model" in c) {
      if (!Object.hasOwn(input.models ?? {}, c.Model.asset))
        throw Error("Unknown asset for " + id);
    } else if (!Object.hasOwn(input.materials, c.Box.material))
      throw Error("Missing material for " + id);
  }
  if (cameras !== 1) throw Error("Expected exactly one camera");
  return input;
}
