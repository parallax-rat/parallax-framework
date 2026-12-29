# Phase 2 · Relay Escape

[Setup](guide.md) · [Scene format](../schemas/game.json) · [Browser simulation](../src/play.ts) · [Native player](../tools/player.gd)

Relay Escape is a small first-person puzzle. The amber hatch separates you from a mint exit. Try the hatch, retrieve the gold badge from the pedestal, then cross the threshold. Save before unlocking and load after opening to test that the lock returns while the badge stays in your inventory.

## Create and play

Start from this branch with Node 24. Use a new sibling folder name. Omitting the flag retains the previous static template.

```sh
npm ci
npm run scaffold -- relay_escape --puzzle
cd ../relay_escape
npm ci
npm run dev
```

Open the URL printed by Vite. For a single-file build run `npm run build:offline` and open dist/standalone.html in a desktop browser with WebGL 2. Browsers can restrict persistent local storage for local files. Use the dev server at a consistent origin if saves are unavailable.

For native play, set GODOT_BIN as described in the guide, run `npm run export:godot`, import the printed project.godot into Godot 4.8 and press F5. Keep player.gd next to main.tscn. The exported game uses built-in resources. It runs without Node or a web view.

| Action | Input |
|---|---|
| Walk and strafe | WASD |
| Look | Click the game, then move the mouse |
| Turn without mouse capture | Left and right arrows |
| Release cursor | Escape |
| Use nearest eligible object | E |
| Save current checkpoint | F |
| Restore checkpoint | R |
| Restart without deleting saved progress | N |

## What is shared

Scene version 1.3.0 adds an optional gameplay section. The schema validates field types and limits. The parser resolves prefab instances, validates references and rejects a blocked spawn. The camera supplies the initial eye position, yaw and pitch. The portable scene stays independent from rendering code.

```mermaid
flowchart TD
  A[Scene JSON] --> B[Expand prefabs and validate actors]
  B --> C[TypeScript simulation]
  B --> D[Godot scene and GDScript]
  E[Shared input route] --> C
  E --> D
  C --> F[Compare each state and checkpoint]
  D --> F
```

Here is the gameplay block for a minimal custom scene. Create the referenced Box entities and a camera in the scene first. Add a steel material for the decorative prefab.

```json
{
  "speed": 3,
  "reach": 1.5,
  "radius": 0.25,
  "actors": {
    "wall": {"type": "solid"},
    "badge": {"type": "pickup"},
    "hatch": {"type": "door", "requires": "badge"},
    "threshold": {"type": "exit", "requires": "hatch"}
  },
  "prefabs": {
    "post": [{"offset": [0, 1, 0], "size": [0.3, 2, 0.3], "material": "steel"}]
  },
  "instances": [{"id": "north", "prefab": "post", "position": [2, 0, -1]}]
}
```

- Speed is meters per second. Both engines cap the movement delta at 50 ms and normalize diagonal motion. Rotation uses yaw and a clamped pitch.
- Collision uses the XZ footprint of designated solid boxes and closed doors, expanded by radius on each axis. Movement subdivides long steps and resolves X then Z to slide along walls. Set the camera height directly. Gravity, stairs, rotated colliders, mesh collision and moving bodies are outside this profile.
- Interactions select the nearest eligible center in horizontal reach. There is no aim or line-of-sight check. Keep targets farther than reach from inaccessible sides of walls. Use unique positions and test ambiguous distances.
- A pickup adds its ID once and hides its mesh. A door requires a pickup ID, retains the item and hides immediately when unlocked. Exit checks the required open door and the player center inside the exit box. Completion stops movement. The HUD wording is specific to the sample.
- Prefabs expand into visual boxes named instanceID_index. The first post above becomes north_0. Add generated IDs to actors to give them behavior. Changing part order changes IDs. Nested prefabs and rotations are outside this profile.
- Pickup, denial and unlock each emit a short spatial sound at the target. Web Audio starts on interaction. Godot uses AudioStreamPlayer3D. Automated tests check events, not perceptual sound equivalence.

## Checkpoints

Each engine stores one local JSON slot per scene ID. The browser uses localStorage under parallax/v1/ID. Godot uses user://parallax_ID.json. The schema stores version 1, scene ID, x, z, yaw and pitch in radians, inventory IDs, opened door IDs and completion. The slots are independent. Do not assume automatic synchronization. A changed layout can invalidate an old save. Use a new scene ID for incompatible revisions.

## Verification

Run these inside an unmodified puzzle scaffold. The controlled replay uses the sample IDs and coordinates. Update the route and expectations together for a different level.

```sh
npm run check
npm run audit
npm run test:replay
npm run test:visual
npm run test:browser
```

The last two require a compatible browser. See [graphics setup](visual.md). Run the browser test last because a fresh Vite build replaces dist.

The 16-step replay drives both implementations with the same movement deltas and interactions. It compares position and orientation to 0.0001 units, checks visibility, event order, inventory, doors and completion at each step, and compares saved JSON. It writes actions.json, web-trace.json, native-trace.json and test-save.json in a fresh export. The replay file stays separate from player saves.

The expected events are locked, pickup, save, open, load, open and exit. The browser test separately uses actual keyboard input and a page reload, then saves start and finish screenshots. The visual check compares only the initial 3D scene with the interactive overlays disabled. Native replay exercises gameplay functions directly. It does not simulate physical keyboard input or validate audio output.
