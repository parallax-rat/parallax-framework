import {
  readdirSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { parse } from "../src/core";
import { assemble } from "../src/three";
import registry from "../schemas/compatibility.json";
const game = parse(JSON.parse(readFileSync("game/scene.json", "utf8")));
import { readModels } from "./read-models";
import { Box3, Mesh } from "three";
const bytes = new Map<string, Uint8Array>();
const models = await readModels(game, bytes);
// Vite bundles the entire model glob. Never ship an unregistered file.
if (existsSync("game/models"))
  for (const file of readdirSync("game/models")) {
    if (file.endsWith(".glb") && !bytes.has(file))
      throw Error("Unregistered model: " + file);
  }
if (process.argv[2] === "replay" && !game.gameplay)
  throw Error("Run test:replay in a --puzzle scaffold");
if (process.argv[2] === "audit" && game.gameplay)
  console.table(game.gameplay.actors);
if (process.argv[2] === "audit") console.table(game.models ?? {});
const { scene, camera } = assemble(game, models);
const lit =
  !!game.environment ||
  Object.values(game.materials).some((m) => typeof m !== "string") ||
  game.entities.some((e) => Object.keys(e.components)[0].endsWith("Light")) ||
  [...models.values()].some((root) => {
    let pbr = false;
    root.traverse((n) => {
      if (n instanceof Mesh && n.material.isMeshStandardMaterial) pbr = true;
    });
    return pbr;
  });
if (lit)
  console.warn(
    "Experimental lighting: Forward+ required. Verify renders with npm run test:visual before distribution.",
  );
const nodes = game.entities.map(({ id, components }) => {
  const kind = Object.keys(components)[0] as keyof typeof registry;
  const mapping = registry[kind];
  const node = scene.children.find((n) => n.name === id)!;
  if (!mapping || node.type !== mapping.three) throw Error("Unmapped " + id);
  node.updateMatrix();
  let geometry;
  if (kind === "Model") {
    const box = new Box3().setFromObject(node, true);
    let triangles = 0;
    let textured = 0;
    const surfaces: string[] = [];
    node.traverse((n) => {
      if (n instanceof Mesh) {
        const m = n.material;
        const signature = [
          m.isMeshStandardMaterial,
          m.map,
          m.metalnessMap,
          m.roughnessMap,
          m.normalMap,
          m.emissiveMap,
          m.aoMap,
        ]
          .map((v) => (v ? "1" : "0"))
          .join("");
        if (signature.slice(1).includes("1")) textured++;
        surfaces.push(signature);
      }
      if (n instanceof Mesh)
        triangles +=
          (n.geometry.index ?? n.geometry.attributes.position).count / 3;
    });
    if (!triangles || box.isEmpty()) throw Error("Empty geometry on " + id);
    geometry = {
      min: box.min.toArray(),
      max: box.max.toArray(),
      triangles,
      textured,
      surfaces: surfaces.sort(),
    };
  }
  return { id, geometry, ...mapping, matrix: node.matrix.toArray() };
});
console.log(game.id, nodes.length, "entities validated");
if (process.argv[2] === "audit")
  console.table(nodes.map(({ matrix, ...r }) => r));
if (["export", "visual", "replay"].includes(process.argv[2])) {
  mkdirSync("builds", { recursive: true });
  const dir = mkdtempSync("builds/" + game.id + "-");
  console.log("Export folder", dir);
  writeFileSync(
    dir + "/project.godot",
    `config_version=5
[application]
config/name="${game.id}"
run/main_scene="res://main.tscn"
[rendering]
renderer/rendering_method="${lit ? "forward_plus" : "gl_compatibility"}"
environment/defaults/default_clear_color=Color(0.062745,0.098039,0.133333,1)
`,
  );
  writeFileSync(dir + "/input.json", JSON.stringify({ game, nodes }));
  for (const [file, content] of bytes)
    writeFileSync(dir + "/" + file + ".bin", content);
  copyFileSync("tools/export.gd", dir + "/export.gd");
  if (game.gameplay) copyFileSync("tools/player.gd", dir + "/player.gd");
  const run = (...args: string[]) =>
    execFileSync(
      process.env.GODOT_BIN || "godot",
      ["--headless", "--path", dir, ...args],
      { stdio: "inherit", timeout: 60000 },
    );
  run("--script", "res://export.gd");
  const report = JSON.parse(readFileSync(dir + "/report.json", "utf8"));
  if (report.checked !== nodes.length) throw Error("Incomplete verification");
  run("--quit-after", "2");
  console.log("Verified", report.checked, "nodes in", dir);
  if (process.argv[2] === "replay")
    await (await import("./replay")).replay(dir, game, run);
  if (process.argv[2] === "visual")
    await (await import("./visual")).visual(dir, camera, nodes);
}
