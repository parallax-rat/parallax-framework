import {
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
const { scene } = assemble(game);
const nodes = game.entities.map(({ id, components }) => {
  const kind = Object.keys(components)[0] as keyof typeof registry;
  const mapping = registry[kind];
  const node = scene.children.find((n) => n.name === id)!;
  if (!mapping || node.type !== mapping.three) throw Error("Unmapped " + id);
  node.updateMatrix();
  return { id, ...mapping, matrix: node.matrix.toArray() };
});
console.log(game.id, nodes.length, "entities validated");
if (process.argv[2] === "audit")
  console.table(nodes.map(({ matrix, ...r }) => r));
if (process.argv[2] === "export") {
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
renderer/rendering_method="gl_compatibility"
environment/defaults/default_clear_color=Color(0.062745,0.098039,0.133333,1)
`,
  );
  writeFileSync(dir + "/input.json", JSON.stringify({ game, nodes }));
  copyFileSync("tools/export.gd", dir + "/export.gd");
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
}
