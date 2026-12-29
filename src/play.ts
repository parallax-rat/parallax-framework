import type { Game, Vec } from "./core";
type Actor =
  { type: "solid" | "pickup" } | { type: "door" | "exit"; requires: string };
export type Gameplay = {
  speed: number;
  radius: number;
  reach: number;
  actors: Record<string, Actor>;
  prefabs: Record<string, { offset: Vec; size: Vec; material: string }[]>;
  instances: { id: string; prefab: string; position: Vec }[];
};
export function expand(input: Game) {
  const g = input.gameplay;
  if (!g) return input;
  if (input.version !== "1.3.0") throw Error("Gameplay requires 1.3.0");
  const entities = input.entities.slice();
  const ids = new Set<string>();
  for (const { id, prefab, position } of g.instances) {
    if (
      ids.has(id) ||
      !Object.hasOwn(g.prefabs, prefab) ||
      !g.prefabs[prefab].length
    )
      throw Error("Invalid prefab instance " + id);
    ids.add(id);
    g.prefabs[prefab].forEach(({ offset, size, material }, i) =>
      entities.push({
        id: id + "_" + i,
        position: position.map((v, k) => v + offset[k]) as Vec,
        rotation: [0, 0, 0],
        components: { Box: { size, material } },
      }),
    );
  }
  for (const [id, a] of Object.entries(g.actors)) {
    const e = entities.find((n) => n.id === id);
    if (!e || !("Box" in e.components) || e.rotation.some(Boolean))
      throw Error("Expected axis-aligned Box for " + id);
    if (
      "requires" in a &&
      g.actors[a.requires]?.type !== (a.type === "door" ? "pickup" : "door")
    )
      throw Error("Invalid requirement on " + id);
  }
  return { ...input, entities, gameplay: { ...g, instances: [] } };
}
export function session(game: Game) {
  const g = game.gameplay!;
  const camera = game.entities.find((e) => "Camera" in e.components)!;
  const actors = Object.entries(g.actors).map(([id, a]) => {
    const e = game.entities.find((e) => e.id === id)!;
    if (!("Box" in e.components)) throw Error(id);
    return {
      id,
      a,
      x: e.position[0],
      z: e.position[2],
      w: e.components.Box.size[0] / 2,
      d: e.components.Box.size[2] / 2,
    };
  });
  const fresh = () => ({
    version: 1,
    scene: game.id,
    x: camera.position[0],
    z: camera.position[2],
    pitch: (camera.rotation[0] * Math.PI) / 180,
    yaw: (camera.rotation[1] * Math.PI) / 180,
    inventory: [] as string[],
    opened: [] as string[],
    complete: false,
  });
  let state = fresh();
  const events: string[] = [];
  function blocked(x: number, z: number, s = state) {
    return actors.some(
      (o) =>
        (o.a.type === "solid" ||
          (o.a.type === "door" && !s.opened.includes(o.id))) &&
        Math.abs(o.x - x) < o.w + g.radius &&
        Math.abs(o.z - z) < o.d + g.radius,
    );
  }
  if (blocked(state.x, state.z)) throw Error("Spawn inside collider");
  function move(dx: number, dz: number) {
    if (state.complete) return;
    const count = Math.ceil(Math.hypot(dx, dz) / g.radius);
    for (let i = 0; i < count; i++) {
      if (!blocked(state.x + dx / count, state.z)) state.x += dx / count;
      if (!blocked(state.x, state.z + dz / count)) state.z += dz / count;
    }
    for (const o of actors)
      if (
        o.a.type === "exit" &&
        state.opened.includes(o.a.requires) &&
        Math.abs(state.x - o.x) <= o.w &&
        Math.abs(state.z - o.z) <= o.d
      ) {
        state.complete = true;
        events.push("exit:" + o.id);
        break;
      }
  }
  function target() {
    let best,
      limit = g.reach;
    for (const o of actors) {
      if (
        !["pickup", "door"].includes(o.a.type) ||
        state.opened.includes(o.id) ||
        state.inventory.includes(o.id)
      )
        continue;
      const distance = Math.hypot(o.x - state.x, o.z - state.z);
      if (distance <= limit) {
        best = o;
        limit = distance;
      }
    }
    return best;
  }
  function use() {
    const o = target();
    if (!o || state.complete) return;
    let event = "locked";
    if (o.a.type === "pickup") {
      state.inventory.push(o.id);
      event = "pickup";
    } else if (o.a.type === "door" && state.inventory.includes(o.a.requires)) {
      state.opened.push(o.id);
      event = "open";
    }
    events.push(event + ":" + o.id);
    return { event, o };
  }
  function restore(raw: string) {
    const s = JSON.parse(raw);
    if (
      s?.version !== 1 ||
      s.scene !== game.id ||
      ![s.x, s.z, s.yaw, s.pitch].every(Number.isFinite) ||
      typeof s.complete !== "boolean" ||
      !Array.isArray(s.inventory) ||
      !Array.isArray(s.opened) ||
      !s.inventory.every((id: string) => g.actors[id]?.type === "pickup") ||
      !s.opened.every((id: string) => {
        const a = g.actors[id];
        return a?.type === "door" && s.inventory.includes(a.requires);
      }) ||
      blocked(s.x, s.z, s)
    )
      throw Error("Invalid checkpoint");
    state = s;
    events.push("load");
  }
  return {
    move,
    target,
    use,
    restore,
    events,
    get state() {
      return state;
    },
    save() {
      events.push("save");
      return JSON.stringify(state);
    },
    restart() {
      state = fresh();
      events.push("restart");
    },
  };
}
