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

import { compare } from "./compare";
import { PNG } from "pngjs";
import { loadModels } from "../src/models";
import { beacon } from "./texture-fixture.mjs";
import { Mesh, MeshBasicMaterial } from "three";
for (const format of ["png", "jpeg"]) {
  test("decode embedded " + format, async () => {
    const models = await loadModels(example(asset), async () => beacon(format));
    const mesh = models.get("model")!.children[0] as Mesh;
    assert.ok(mesh.material instanceof MeshBasicMaterial && mesh.material.map);

    const { width, height } = mesh.material.map.image as {
      width: number;
      height: number;
    };
    assert.deepEqual([width, height], [64, 64]);
  });
}
for (const [key, value] of Object.entries({
  uri: "outside.png",
  mimeType: "image/webp",
})) {
  test("reject image " + key, () => {
    const bytes = beacon();
    const end = 20 + bytes.readUInt32LE(12);
    const doc = JSON.parse(bytes.subarray(20, end).toString());
    doc.images[0][key] = value;
    delete doc.accessors[0].max;
    delete doc.accessors[0].min;
    const json = JSON.stringify(doc);
    assert.ok(json.length <= end - 20);
    bytes.write(json.padEnd(end - 20), 20);
    assert.throws(() => inspect(bytes), /embedded PNG/);
  });
}
test("localized missing texture fails despite a passing frame", () => {
  const frame = () => new PNG({ width: 100, height: 100 });
  const a = frame(),
    b = frame(),
    diff = frame();
  for (let i = 0; i < 10000; i++) {
    a.data[4 * i] = (i % 2) * 255;
    b.data[4 * i] = i % 100 < 10 && i < 1000 ? 0 : a.data[4 * i];
  }
  assert.ok(compare(a, b, diff, [0, 0, 100, 100], 0.025).pass);
  assert.ok(!compare(a, b, diff, [0, 0, 10, 10], 0.08).pass);
});

import { studio } from "./studio.mjs";
import {
  DirectionalLight,
  SpotLight,
  PointLight,
  MeshStandardMaterial,
  Vector3,
} from "three";
test("lighting studio preserves light controls and negative Z aim", async () => {
  const game = parse(studio("studio"));
  const models = await loadModels(game, async () => beacon("png", true));
  const { scene } = assemble(game, models);
  const spot = scene.getObjectByName("accent");
  const point = scene.getObjectByName("fill");
  const sun = scene.getObjectByName("sun");
  assert.ok(
    spot instanceof SpotLight &&
      point instanceof PointLight &&
      sun instanceof DirectionalLight,
  );
  assert.deepEqual(
    [
      spot.distance,
      point.distance,
      sun.castShadow,
      spot.castShadow,
      point.castShadow,
    ],
    [7, 6, true, true, false],
  );
  assert.equal(spot.angle, (27 * Math.PI) / 180);
  assert.deepEqual(spot.target.position.toArray(), [0, 0, -1]);
  assert.ok(
    spot.target
      .getWorldPosition(new Vector3())
      .distanceTo(new Vector3(0, 1, 0)) <
      spot.position.distanceTo(new Vector3(0, 1, 0)),
  );
  const mesh = models.get("beacon")!.children[0] as Mesh;
  const mat = mesh.material;
  assert.ok(
    mat instanceof MeshStandardMaterial &&
      mat.map &&
      mat.normalMap &&
      mat.emissiveMap &&
      mat.roughnessMap &&
      mat.metalnessMap,
  );
});
for (const [key, value] of Object.entries({
  angle: 90,
  range: 0,
  shadows: 1,
  color: "red",
  intensity: -1,
})) {
  test("reject invalid light " + key, () => {
    const s = parse(studio("studio"));
    Object.assign(
      s.entities.find((e) => "SpotLight" in e.components)!.components as object,
      {
        SpotLight: {
          color: "#ffffff",
          shadows: true,
          intensity: 1,
          angle: 45,
          range: 6,
          [key]: value,
        },
      },
    );
    assert.throws(() => parse(s));
  });
}
test("reject incompatible lighting schema", () =>
  assert.throws(() => parse({ ...parse(studio("studio")), version: "1.1.0" })));
test("reject invalid tone mapper", () => {
  const s = parse(studio("studio"));
  assert.throws(() =>
    parse({ ...s, environment: { ...s.environment, toneMapping: "unknown" } }),
  );
});

import { puzzle } from "./puzzle.mjs";
import { session } from "../src/play";
test("prefab expansion is stable and leaves the authoring data unchanged", () => {
  const raw = puzzle("bay");
  const game = parse(raw);
  assert.deepEqual(parse(game), game);
  assert.deepEqual(parse(raw), game);
  assert.equal(game.entities.filter((e) => e.id.includes("_bay_")).length, 20);
});
test("solid actors stop even a large movement", () => {
  const s = session(parse(puzzle("bay")));
  s.move(0, -25);
  assert.equal(s.state.z, -1.5);
  s.use();
  assert.deepEqual(s.events, ["locked:hatch"]);
});
test("restore refuses foreign and malformed saves", () => {
  const s = session(parse(puzzle("bay")));
  const initial = s.save();
  for (const patch of [
    { scene: "other" },
    { opened: ["hatch"] },
    { inventory: ["hatch"] },
    { z: -2 },
    { x: null },
    { complete: "yes" },
  ]) {
    assert.throws(() =>
      s.restore(JSON.stringify({ ...JSON.parse(initial), ...patch })),
    );
    assert.deepEqual(s.state, JSON.parse(initial));
  }
});
test("door requires an existing pickup", () => {
  const game = parse(puzzle("bay"));
  game.gameplay!.actors.hatch = { type: "door", requires: "left" };
  assert.throws(() => parse(game), /requirement/);
});
test("collisions require aligned boxes", () => {
  const game = parse(puzzle("bay"));
  game.entities.find((e) => e.id === "hatch")!.rotation[1] = 45;
  assert.throws(() => parse(game), /axis-aligned/);
});
test("pickup is one-shot, restart clears inventory", () => {
  const s = session(parse(puzzle("bay")));
  s.move(0, -3);
  s.move(-1, 0);
  s.use();
  s.use();
  assert.deepEqual(s.events, ["pickup:badge"]);
  s.restart();
  assert.deepEqual(s.state.inventory, []);
});
