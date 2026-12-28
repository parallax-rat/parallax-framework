import test from "node:test";
import assert from "node:assert/strict";
import data from "../game/scene.json";
import { parse } from "../src/core";
import { assemble } from "../src/three";
import registry from "../schemas/compatibility.json";
import schema from "../schemas/game.json";
test("schema and registry agree", () =>
  assert.deepEqual(
    Object.keys(
      schema.properties.entities.items.properties.components.properties,
    ).sort(),
    Object.keys(registry).sort(),
  ));
test("Three scene retains identities, positions and lens", () => {
  const game = parse(data);
  const { scene, camera } = assemble(game);
  assert.deepEqual(
    scene.children.map((n) => [n.name, n.position.toArray()]),
    game.entities.map((e) => [e.id, e.position]),
  );
  assert.equal(
    camera.fov,
    data.entities.find((e) => e.components.Camera)?.components.Camera?.fov,
  );
});
const fixture = {
  version: "1.0.0",
  id: "room",
  materials: { blue: "#112233" },
  entities: [
    {
      id: "eye",
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      components: { Camera: { fov: 60 } },
    },
    {
      id: "cube",
      position: [1, 2, 3],
      rotation: [23, 41, 18],
      components: { Box: { size: [1, 1, 1], material: "blue" } },
    },
  ],
};
test("minimal scene", () => {
  parse(fixture);
});
for (const [label, mutate] of Object.entries<(s: typeof fixture) => void>({
  duplicate: (s) => (s.entities[1].id = "eye"),
  missing: (s) => (s.entities[1].components.Box!.material = "red"),
  unsupported: (s) => Object.assign(s.entities[1].components, { Shader: {} }),
  version: (s) => (s.version = "2"),
  negative: (s) => (s.entities[1].components.Box!.size[0] = -1),
  vector: (s) => s.entities[1].position.pop(),
  camera: (s) => s.entities.shift(),
  unsafe: (s) => (s.id = "../oops"),
  extra: (s) => Object.assign(s, { script: "a.js" }),
})) {
  test("reject " + label, () => {
    const s = structuredClone(fixture);
    mutate(s);
    assert.throws(() => parse(s));
  });
}
