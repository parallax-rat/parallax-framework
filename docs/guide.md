# Developer guide

[Overview](../README.md) · [Roadmap](roadmap.md) · [Contribution workflow](../CONTRIBUTING.md)

## Install

Use [Node.js](https://nodejs.org/) 24 with bundled npm. Use [Godot](https://godotengine.org/download/) 4.8 standard for the native path. The browser preview needs WebGL 2. Git is optional for an extracted archive. Run commands from the project root. The initial npm install needs registry access. The sample loads no remote assets at runtime.

Check Node with `node -v` and npm with `npm -v`. Run `npm ci` to install locked dependencies. Use a clean working copy because ci replaces node_modules. Godot can live outside PATH. Set GODOT_BIN to the executable path for the current shell, without extra command flags.

**Windows PowerShell** — substitute your extracted console executable.

```powershell
$env:GODOT_BIN = 'C:\Tools\Godot\Godot_v4.8-stable_win64_console.exe'
& $env:GODOT_BIN --version
npm run export:godot
```

**macOS**

```sh
export GODOT_BIN="/Applications/Godot.app/Contents/MacOS/Godot"
"$GODOT_BIN" --version
npm run export:godot
```

**Linux** — if the executable is named godot4, use the following.

```sh
export GODOT_BIN="$(command -v godot4)"
"$GODOT_BIN" --version
npm run export:godot
```

## Command reference

| npm command | What it checks or writes |
|---|---|
| ci | Recreates dependencies using package-lock.json |
| run dev | Serves index.html and src/main.ts. Save JSON to refresh the preview |
| run validate | Parses scene data, checks references and constructs the Three scene in memory |
| run audit | Also prints IDs, engine classes and structural status |
| test | Runs the Node test suite with TypeScript loading |
| run build | Checks types and bundles the preview in dist/ |
| run check | Runs tests, then builds with validation |
| run export:godot | Validates, generates a project, compares nodes and starts Godot for two frames |
| run test:visual | [Compare browser and Godot captures](visual.md) after building and exporting |
| run scaffold -- game_id | Copies the current template into an unused sibling directory |

GitHub Actions runs check, audit and a headless Godot 4.8 export on Linux. The Vite bundle may trigger a size warning from the Three.js dependency. Track download cost before shipping.

## First edit

1. Run the sample once. Keep the export folder for comparison.
2. In game/scene.json change materials.amber to `#bc8cff`. The lintel, jambs and six floor stripes share that material.
3. Change the first coordinate of both crate and band from -1.8 to -1. Moving one alone leaves the other behind because transforms are independent.
4. Add the following object inside entities, separated from its neighbors by commas. It adds a low step in front of the doorway.

```json
{
  "id": "step",
  "position": [0, 0.08, -4.35],
  "rotation": [0, 0, 0],
  "components": {
    "Box": { "size": [2, 0.16, 0.7], "material": "side" }
  }
}
```

5. Run npm run check and npm run export:godot. Expect 32 nodes. Open the new main.tscn and inspect step under the root. Match the camera preview to the browser at the same aspect ratio.
6. For a failure test change side on the new step to missing. Validation must identify step. Restore side and rerun before committing.

## Format 1.3.0

[Playable scenes](gameplay.md) add a gameplay block, box prefabs and interaction roles. Earlier scene versions remain valid.

See [Lighting studio](lighting.md) for optional environment, PBR material objects and light components.

[Schema](../schemas/game.json) defines the wire format. [Core](../src/core.ts) adds cross-reference checks. Unknown keys are errors. Schema version and framework release version are independent.

| Field | Contract |
|---|---|
| version | Use 1.2.0 for lighting and 1.1.0 for the optional [models registry](models.md). Legacy 1.0.0 files without models still load |
| id | Scene ID. IDs begin with a lowercase ASCII letter, followed by lowercase letters, digits or underscores, up to 63 characters total |
| materials | Inline asset registry keyed by ID. Values are six-digit sRGB hex colors beginning with # |
| entities | Ordered list with unique IDs. Each becomes a direct child of the root |
| position | Three world coordinates in meters, each between -10000 and 10000 |
| rotation | Degrees in [x,y,z] order, each between -360 and 360. Both adapters use YXZ Euler composition |
| components | Exactly one of Box, Model, Camera, DirectionalLight, PointLight or SpotLight per entity in this version |
| Box.size | Full dimensions along local axes. Each must be positive and at most 10000 meters. Pivot at center |
| Box.material | Existing key in materials. String colors are unlit |
| Camera.fov | Vertical degrees from 5 to 150. Exactly one camera per scene |

Use a right-handed frame with +Y up, +X right and camera forward along -Z at zero rotation. Camera clipping planes are 0.05 and 30000 meters. Avoid extreme coordinates and thin overlapping surfaces. Godot uses finite precision. Scale is implicit in box dimensions.

## Export internals and guarantees

[CLI](../tools/cli.ts) assembles the Three scene without a browser, records its column-major matrices and resolves each component against the [registry](../schemas/compatibility.json). It creates builds/ID-randomSuffix containing project.godot, input.json and export.gd. Godot creates native nodes, assigns scene ownership and saves a PackedScene. The scene uses built-in resources and runs without Node or a JavaScript interpreter.

[Native verifier](../tools/export.gd) reopens main.tscn ignoring the resource cache. It checks child count and order, names, classes, transforms against Three matrices, dimensions, material colors and vertical FOV against source data. For Model nodes it also compares textured surface counts, triangle counts and world bounds with Three.js. report.json records engine version and checked count. Treat only a successful CLI exit as completion. Failed exports can leave diagnostic folders. The report precedes the two-frame smoke launch.

Structural status means the mapping has checks. It does not certify pixel equivalence, physics or performance. The renderer, display color management and viewport aspect can affect appearance. The audit covers declared entities only. Arbitrary source edits require code review.

The scene JSON is authoritative. Exports are snapshots. A new export never merges native edits. Copy valuable native changes out of ignored builds/ before cleaning. Keep a separate Git repository for production work.

## Assistant integration

The scaffold carries AGENTS.md, CLAUDE.md and .agents/skills/parallax-framework/SKILL.md. Tools that do not discover these files automatically can read them explicitly. For cross-project use, add this paragraph to your existing personal coding instructions and replace the placeholder with your checkout path.

> For every new Three.js game, use the Parallax Framework at CHECKOUT_PATH. Read its AGENTS.md and scaffold a sibling project. Keep authored content in validated JSON and preserve stable IDs. Ask me before any unsupported feature, lossy approximation or engine-only implementation. Record approved exceptions with project scope. Continue independent tasks and verify both runtimes.

The project never edits personal settings automatically. For updates, compare the pinned lockfile, adapters and schema against the new checkout in a branch. Preserve game/ and rerun both verification paths before merging.

## Troubleshooting

| Symptom | Investigation |
|---|---|
| ENOENT when exporting | Check GODOT_BIN in the same shell and run the version command |
| Vite shows a blank preview | Check WebGL 2 support and console errors. Use the Vite URL instead of opening index.html directly |
| additionalProperties | Inspect the instancePath and rejected key. Request support before adding a new field |
| Missing material | Check spelling and case of the entity's registry key |
| Native comparison failure | Inspect input.json and main.tscn for the reported ID. Check precision and Euler order |
| EEXIST during scaffolding | Choose a new sibling name. Existing folders are protected |
| Old changes appear missing | Confirm the exact export path in the CLI output. Each run creates a separate project |
