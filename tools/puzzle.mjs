import { writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
export function puzzle(id) {
  const entities = [
    {
      id: "view",
      position: [0, 1.6, 4],
      rotation: [0, 0, 0],
      components: { Camera: { fov: 68 } },
    },
  ];
  const gameplay = {
    speed: 3,
    radius: 0.25,
    reach: 1.5,
    actors: {},
    prefabs: {},
    instances: [],
  };
  function box(id, position, size, material, actor) {
    entities.push({
      id,
      position,
      rotation: [0, 0, 0],
      components: { Box: { size, material } },
    });
    if (actor) gameplay.actors[id] = actor;
  }
  const wall = { type: "solid" };
  box("floor", [0, -0.1, 0], [8, 0.2, 14], "floor");
  box("roof", [0, 3.5, 0], [8, 0.2, 14], "dark");
  box("back", [0, 1.7, 6], [8, 3.4, 0.2], "steel", wall);
  box("end", [0, 1.7, -6], [8, 3.4, 0.2], "teal", wall);
  for (const i of [-1, 1]) {
    const s = i === 1 ? "right" : "left";
    box(s, [4 * i, 1.7, 0], [0.2, 3.4, 12], "steel", wall);
    box(s + "_partition", [2.5 * i, 1.7, -2], [3, 3.4, 0.3], "panel", wall);
    box(s + "_jamb", [1.04 * i, 1.45, -1.76], [0.08, 2.9, 0.16], "amber");
    box(s + "_lane", [0.84 * i, 0.006, 1], [0.035, 0.01, 5.8], "stripe");
    box(s + "_exit", [0.95 * i, 1.5, -5.8], [0.08, 3, 0.1], "mint");
    for (let j = 0; j < 5; j++)
      gameplay.instances.push({
        id: s + "_bay_" + j,
        prefab: "rib",
        position: [3.76 * i, 0, j * 2 - 4],
      });
  }
  gameplay.prefabs.rib = [
    { offset: [0, 1.7, 0], size: [0.25, 3.4, 0.28], material: "dark" },
    { offset: [0, 2, 0], size: [0.28, 0.9, 0.18], material: "mint" },
  ];
  for (let j = 0; j < 5; j++)
    box("lamp_" + j, [0, 3.36, j * 2 - 4], [2.5, 0.05, 0.22], "white");
  // Recessed service panels and threshold markings.
  for (const i of [-1, 1]) {
    const s = i > 0 ? "r" : "l";
    box(s + "_base", [2.45 * i, 0.12, -1.8], [2.78, 0.24, 0.08], "dark");
    box(s + "_cap", [2.45 * i, 3.25, -1.8], [2.78, 0.3, 0.08], "dark");
    box(s + "_track", [i * 1.08, 1.48, -1.82], [0.22, 2.96, 0.06], "dark");
    for (let j = 0; j < 6; j++) {
      box(
        s + "_vent_" + j,
        [i * 2.62, 2.41 - j * 0.082, -1.81],
        [1.12, 0.035, 0.04],
        "dark",
      );
      box(
        s + "_step_" + j,
        [i * 1.07, 0.014, j * 0.78 - 1.25],
        [0.28, 0.02, 0.065],
        "stripe",
      );
    }
    for (let j = 0; j < 4; j++)
      box(
        s + "_seam_" + j,
        [i * 1.94, 0.003, j * 1.6 - 1.2],
        [3.85, 0.005, 0.025],
        "dark",
      );
  }
  box("signal", [0, 3.1, -1.82], [0.82, 0.085, 0.04], "amber");
  box("reader", [1.37, 1.32, -1.78], [0.32, 0.5, 0.12], "dark");
  box("scanner", [1.37, 1.4, -1.71], [0.21, 0.044, 0.02], "gold");
  box("socket", [-2.2, 0.62, 1.51], [0.8, 0.82, 0.035], "panel");
  for (let j = 0; j < 3; j++)
    box(
      "socket_" + j,
      [-2.2, 0.8 - 0.09 * j, 1.54],
      [0.48, 0.035, 0.035],
      "dark",
    );
  box("header", [0, 3.14, -2], [2, 0.55, 0.3], "dark");
  box("hatch", [0, 1.45, -2], [2, 2.9, 0.26], "rust", {
    type: "door",
    requires: "badge",
  });
  box("plinth", [-2.2, 0.56, 1], [1, 1.12, 1], "teal", wall);
  box("pad", [-2.2, 1.13, 1], [0.95, 0.05, 0.95], "amber");
  box("badge", [-2.2, 1.42, 1], [0.36, 0.5, 0.08], "gold", { type: "pickup" });
  box("threshold", [0, 0.01, -5], [2, 0.02, 1], "mint", {
    type: "exit",
    requires: "hatch",
  });
  return {
    version: "1.3.0",
    id,
    materials: {
      dark: "#0e1922",
      steel: "#203846",
      floor: "#152631",
      panel: "#305260",
      stripe: "#407482",
      teal: "#175962",
      mint: "#5af2de",
      amber: "#f99247",
      gold: "#ffe566",
      white: "#bcf6ee",
      rust: "#993e22",
    },
    entities,
    gameplay,
  };
}
export function writePuzzle(dir, id) {
  // Only remove the unused models folder from the newly created scaffold.
  rmSync(join(dir, "game/models"), { recursive: true, force: true });
  writeFileSync(
    join(dir, "game/scene.json"),
    JSON.stringify(puzzle(id), null, 2),
  );
}
