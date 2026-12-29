import test from "node:test";
import assert from "node:assert/strict";
import data from "../game/scene.json";
import { readModels } from "./read-models";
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
test("Three scene retains identities, positions and lens", async () => {
  const game = parse(data);
  const { scene, camera } = assemble(game, await readModels(game));
  assert.deepEqual(
    scene.children.map((n) => [n.name, n.position.toArray()]),
    game.entities.map((e) => [e.id, e.position]),
  );
  assert.equal(
    camera.fov,
    game.entities.flatMap((e) =>
      "Camera" in e.components ? [e.components.Camera.fov] : [],
    )[0],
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

import { inspect } from "../src/models";
import { readFileSync } from "node:fs";

test("legacy scenes cannot opt into a model registry accidentally", () => {
  assert.throws(() => parse({ ...fixture, models: {} }), /1.1.0/);
});
test("unregistered model", () => {
  assert.throws(
    () =>
      parse({
        ...fixture,
        version: "1.1.0",
        entities: [
          ...fixture.entities,
          {
            ...fixture.entities[0],
            id: "missing",
            components: { Model: { asset: "lost" } },
          },
        ],
      }),
    /Unknown asset/,
  );
});
const asset = { file: "absent.glb", credit: "Test authors", license: "MIT" };
function example(entry: typeof asset) {
  return parse({ ...fixture, version: "1.1.0", models: { model: entry } });
}
for (const file of [
  "../escape.glb",
  "https://example.org/b.glb",
  "bad.gltf",
  "a.glb?x",
]) {
  test("reject " + file, () =>
    assert.throws(() => example({ ...asset, file })),
  );
}
test("require provenance", () =>
  assert.throws(() => example({ ...asset, license: " " })));
test("missing asset file", async () => {
  await assert.rejects(readModels(example(asset)), /absent.glb/);
});
test("corrupt header", () =>
  assert.throws(() => inspect(new Uint8Array(24)), /header/));
test("reject embedded external references before loading", () => {
  const buf = readFileSync("tools/fixtures/beacon.glb");
  const end = 20 + buf.readUInt32LE(12);
  const doc = JSON.parse(buf.subarray(20, end).toString());
  doc.buffers[0].uri = "external.bin";
  const json = JSON.stringify(doc);
  assert.ok(json.length <= end - 20);
  buf.write(json.padEnd(end - 20), 20);
  assert.throws(() => inspect(buf), /self-contained/);
});
