import { beacon } from "./texture-fixture.mjs";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

export function studio(id) {
  const scene = {
    version: "1.2.0",
    id,
    models: {
      beacon: {
        file: "beacon.glb",
        credit: "Parallax Framework contributors",
        license: "MIT",
      },
    },
    environment: {
      ambient: "#9bb4de",
      intensity: 0.45,
      toneMapping: "linear",
      exposure: 1,
    },
    materials: {
      slate: {
        color: "#637384",
        metallic: 0.12,
        roughness: 0.72,
        emissive: "#000000",
      },
      brass: {
        color: "#df964d",
        metallic: 0.65,
        roughness: 0.32,
        emissive: "#000000",
      },
      strip: {
        color: "#102028",
        metallic: 0,
        roughness: 0.5,
        emissive: "#56e5dc",
      },
    },
    entities: [],
  };
  const add = (id, position, components, rotation = [0, 0, 0]) =>
    scene.entities.push({ id, position, components, rotation });
  const box = (id, position, size, material = "slate", yaw = 0) =>
    add(id, position, { Box: { size, material } }, [0, yaw, 0]);
  add("view", [0, 1.9, 4], { Camera: { fov: 46 } }, [-9, 0, 0]);
  box("floor", [0, -0.1, 0], [18, 0.2, 16]);
  box("back", [0, 3, -4], [18, 6, 0.2]);
  for (const side of [-1, 1]) {
    const name = side === 1 ? "east" : "west";
    box(name, [side * 2.6, 1.2, -1], [0.8, 2.4, 0.9], "slate", side * 20);
    box(
      name + "_strip",
      [side * 2.6, 2.15, -1],
      [0.81, 0.06, 0.91],
      "strip",
      side * 20,
    );
  }
  box("platform", [0, 0.25, 0], [1.7, 0.5, 1.7], "brass", 22);
  box("rim", [0, 0.51, 0], [1.72, 0.035, 1.72], "strip", 22);
  add("marker", [0, 1.38, 0], { Model: { asset: "beacon" } }, [0, 30, 0]);
  add(
    "sun",
    [0, 5, 3],
    { DirectionalLight: { color: "#ffe3ba", intensity: 1.1, shadows: true } },
    [-50, -32, 0],
  );
  add("fill", [-2, 1.8, 0.8], {
    PointLight: { color: "#49aaff", intensity: 4, range: 6, shadows: false },
  });
  add(
    "accent",
    [2, 3, 2],
    {
      SpotLight: {
        color: "#ff7644",
        intensity: 12,
        range: 7,
        angle: 27,
        shadows: true,
      },
    },
    [-35, 45, 0],
  );
  return scene;
}
export function writeStudio(dir, id) {
  writeFileSync(
    join(dir, "game/scene.json"),
    JSON.stringify(studio(id), null, 2),
  );
  writeFileSync(join(dir, "game/models/beacon.glb"), beacon("png", true));
}
