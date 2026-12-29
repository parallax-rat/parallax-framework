import assert from "node:assert/strict";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
import { session } from "../src/play";
import type { Game } from "../src/core";
export function replay(
  dir: string,
  game: Game,
  run: (...args: string[]) => void,
) {
  const actions = [
    [0, -5],
    "use",
    [0, -2],
    [0, 2.5],
    [-1.25, 0],
    "use",
    "save",
    [1.25, 0],
    [0, -2],
    "use",
    [0, -2],
    "load",
    [1.25, 0],
    [0, -2],
    "use",
    [0, -4],
  ] as const;
  const sim = session(game);
  let checkpoint = "";
  const trace = actions.map((action, i) => {
    if (typeof action !== "string") sim.move(action[0], action[1]);
    else if (action === "use") sim.use();
    else if (action === "save") checkpoint = sim.save();
    else sim.restore(checkpoint);
    if (i === 2)
      assert.equal(sim.state.z, -1.5, "closed hatch must block movement");
    if (i === 11) assert.deepEqual(sim.state, JSON.parse(checkpoint));
    return structuredClone({
      state: sim.state,
      events: sim.events,
      hidden: [...sim.state.inventory, ...sim.state.opened].sort(),
    });
  });
  assert.ok(sim.state.complete);
  assert.deepEqual(sim.events, [
    "locked:hatch",
    "pickup:badge",
    "save",
    "open:hatch",
    "load",
    "open:hatch",
    "exit:threshold",
  ]);
  writeFileSync(dir + "/actions.json", JSON.stringify(actions));
  writeFileSync(dir + "/web-trace.json", JSON.stringify(trace, null, 2));
  copyFileSync("tools/replay.gd", dir + "/replay.gd");
  run("--script", "res://replay.gd");
  const native = JSON.parse(readFileSync(dir + "/native-trace.json", "utf8"));
  assert.equal(native.length, trace.length);
  function compare(s: typeof sim.state, t: typeof sim.state) {
    const { x, z, yaw, pitch, ...rest } = s;
    const { x: tx, z: tz, yaw: tyaw, pitch: tp, ...other } = t;
    assert.ok(
      Math.abs(x - tx) < 0.0001 &&
        Math.abs(z - tz) < 0.0001 &&
        Math.abs(yaw - tyaw) < 0.0001 &&
        Math.abs(pitch - tp) < 0.0001,
    );
    assert.deepEqual(rest, other);
  }
  trace.forEach((step, i) => {
    compare(step.state, native[i].state);
    assert.deepEqual(step.events, native[i].events);
    assert.deepEqual(step.hidden, native[i].hidden);
  });
  compare(
    JSON.parse(checkpoint),
    JSON.parse(readFileSync(dir + "/test-save.json", "utf8")),
  );
  console.log(
    "Matched all",
    trace.length,
    "steps and checkpoint:",
    sim.events.join(" → "),
  );
}
