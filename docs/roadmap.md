# Roadmap

[Home](../README.md) · [Developer guide](guide.md)

Milestones describe outcomes. Dates depend on testing and contributor availability.

```mermaid
flowchart TD
  A[1 · Foundation] --> B[Two engines load the same room]
  B --> C[2 · Playable prototype]
  C --> D[Complete the same puzzle twice]
  D --> E[3 · Live editor]
  E --> F[Save and reopen a level edit]
  F --> G[4 · Cinematics and genre modules]
  G --> H[Replay a timed encounter]
  H --> I[5 · Production pipeline]
  I --> J[Re-export without losing native work]
  classDef current fill:#126454,color:#fff,stroke:#64d8bf
  classDef future fill:#22364b,color:#fff,stroke:#91aac4
  class A,B,C,D current
  class E,F,G,H,I,J future
```

Green marks implemented previews. Blue marks planned work.

## 1 · Foundation — active

- [x] Standalone starter, optional agent instructions and clean scaffold command
- [x] Versioned JSON contract, stable entity IDs and inline material assets
- [x] Three.js preview, native Godot writer and structural verification
- [x] Unit tests, browser bundle and CI definition
- [x] Static unlit external GLB registry with missing-file checks and license metadata
- [x] Native export job for Linux CI
- [x] Browser and Godot screenshot comparison for the sample room
- [x] Embedded PNG and JPEG base-color maps
- [x] Experimental [lighting studio](lighting.md) and PBR map verification
- [ ] Windows and macOS verification
- [ ] Versioned distribution and migration fixtures

**Acceptance:** A fresh checkout can reproduce the sample on both engines. Before declaring a stable release, repeat on Windows, macOS and Linux with an external asset.

## 2 · Playable prototype — preview

- [x] [Relay Escape](gameplay.md) with controls, static collision and spatial audio cues
- [x] Prefab expansion, inventory, door flags and persistent checkpoint
- [x] Browser keyboard playthrough and 16-step cross-engine replay

Define input actions, player movement, collision shapes and interaction distances. Add prefab composition, spatial audio, state flags, inventory and checkpoint serialization. Design behavior contracts and implement them separately in each engine.

**Acceptance:** Walk through a test level, find a key, unlock a door and reload a checkpoint. Compare event order and saved state across engines, allowing documented physics tolerances.

## 3 · Live editor

Add selection, transforms, hierarchy, inspector, undo, local saving, event tracing and capability warnings. Exclude authoring tools from release builds.

**Acceptance:** Move a prop during preview, undo, redo, save, restart and export. Verify the transform and stable ID with no unrelated scene changes.

## 4 · Cinematics and genre modules

Define timeline clocks, easing, camera cuts, animation tracks, facial poses, subtitles, lighting cues and sound. Keep genre mechanics optional. Start with visibility triggers and an encounter that changes when the player looks away.

**Acceptance:** Scrub and replay a sequence in both engines. Compare cue times within one authored frame. Review lighting and shader differences with the creator.

## 5 · Production pipeline

Introduce manifests, asset caching, inherited native scenes, conflict detection, release packaging and performance budgets. Preserve the original snapshot export as a recovery path.

**Acceptance:** Change one source object after a native override. Re-export, retain unrelated edits, report conflicts before writing and demonstrate recovery from a clean checkout.
