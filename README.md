# Parallax Framework

**Author a room once. Preview it in Three.js. Open it as an editable Godot scene.**

[Setup and reference](docs/guide.md) · [Roadmap](docs/roadmap.md) · [Contribute](CONTRIBUTING.md) · [MIT](LICENSE)

**0.5.0-preview.1 · Phase 2 playable preview** • Node 24 • Godot 4.8 • TypeScript

Parallax gives new games a common scene format. Change a dimension in JSON and both engines receive the same edit. The included Relay room uses 29 boxes, five shared materials, a GLB beacon and a perspective camera. It has no external art dependencies.

```mermaid
flowchart TD
  A[game/scene.json] --> B[Schema and reference checks]
  B --> C[Three.js scene]
  C --> D[Browser preview]
  C --> E[Expected transforms]
  B --> F[Godot scene builder]
  F --> G[Save and reopen main.tscn]
  E --> H[Compare native nodes]
  G --> H
  H --> I[Verification report]
```

## Play Relay Escape

Create a first-person puzzle with shared inventory, collisions, spatial sound cues, doors and checkpoints. [Controls, JSON reference and verification](docs/gameplay.md).

```sh
npm ci
npm run scaffold -- relay_escape --puzzle
cd ../relay_escape
npm ci
npm run dev
```

Run `npm run build:offline` for a standalone HTML file or `npm run export:godot` for an editable native project. Use `npm run test:replay` to compare the two gameplay implementations.

## Lighting preview

Try the [PBR lighting studio](docs/lighting.md) with `npm run scaffold -- light_lab --studio`. Compare linear and ACES renders, inspect native lights and shadows, and verify embedded material maps. The default Relay scene remains unlit.

## First run

Download and extract the source or clone this repository. Open a terminal in the folder containing package.json. Install Node.js 24 with npm. For native export install the standard Godot 4.8 executable and make it available as godot on PATH. [Windows and macOS examples](docs/guide.md#install).

```sh
npm ci
npm run check
npm run dev
```

Open the local URL printed by Vite. Expect a dark corridor with mint rails, amber floor markings, a crate on the left and a multicolored beacon on the right. Stop with Ctrl+C or use another terminal for the next commands.

```sh
npm run audit
npm run export:godot
```

Look for **Verified 31 nodes**. Import the printed folder's project.godot in Godot, open main.tscn and press F6. Each export gets a fresh directory. Preserve any hand edits separately.

## Start a game

Run from a clean checkout. Pick an unused sibling directory name.

```sh
npm run scaffold -- night_shift
cd ../night_shift
npm ci
npm run dev
```

The scaffold copies the current scene and toolchain. It includes project instructions and an optional assistant skill. No AI account is required. Keep private assets in your game repository.

## Scope

| Supported now | Planned |
| --- | --- |
| One flat scene, stable IDs, positions and rotations | Nested hierarchy and multiple scenes |
| Unlit and PBR materials, three light types and shadows | Animation and HDR environments |
| First-person controls, box prefabs, inventory and locks | Advanced physics and AI |
| Native export, structural and [visual tests](docs/visual.md) | Cinematics, incremental updates |

Arbitrary Three.js scripts, GLSL and existing games require adaptation. Unknown components fail validation. See the [model import guide](docs/models.md) for the supported GLB subset. Gameplay must use the supported actor contracts. Read the [five-phase roadmap](docs/roadmap.md) for acceptance criteria.
