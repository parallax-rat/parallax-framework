# Import a static model

[Guide](guide.md) · [Example scene](../game/scene.json) · [Supported components](../schemas/compatibility.json)

The multicolored beacon in Relay is an eight-triangle model authored for this repository. Use it to check the pipeline before bringing in your own art. Both engines read the same binary. No Blender installation is required.

## Add a second model

1. Copy game/models/beacon.glb to game/models/test.glb.
2. In game/scene.json, use version 1.1.0 and add this entry inside models alongside beacon. Credit and license should describe the actual file. For other assets keep attribution and license texts required for distribution with your release.

```json
"test_marker": {
  "file": "test.glb",
  "license": "MIT",
  "credit": "Parallax Framework contributors"
}
```

3. Append this object to entities. Remember the comma after the preceding object.

```json
{
  "id": "upper_marker",
  "position": [1.6, 2.3, -1.8],
  "rotation": [15, 30, 10],
  "components": { "Model": { "asset": "test_marker" } }
}
```

4. Run npm run audit. Check the credit and filename. Run npm run dev and look above the original beacon. Run npm run check and npm run export:godot. Expect 32 verified entities. Inspect upper_marker in main.tscn.
5. To reuse one model without duplicating files, reference beacon from multiple entities. Remove the test_marker registry entry and test.glb together.

## Preparing art

Use a single glTF 2.0 binary scene with an embedded buffer. Export triangle meshes with opaque KHR_materials_unlit materials and solid base colors or an embedded PNG or JPEG base-color map using TEXCOORD_0. Apply transforms as needed in your modeling tool. Keep local origins meaningful and model in meters. Avoid unused vertices. Name files using lowercase ASCII letters, digits, underscores and hyphens, starting with a letter and ending in .glb. No subdirectories, network paths or symlinks. Keep unrelated models outside game/models because Vite collects the folder.

This profile excludes PBR shading, normal, emissive, occlusion and metallic-roughness maps, vertex colors, cameras, animation, skinning, morph targets, compression extensions and external resources. Preserve source art. Discuss a new mapping before accepting any fidelity loss. The license and credit fields are declarations. Validation checks presence only.

## What the checks prove

The CLI checks the container and supported features before Khronos validation and Three.js loading. Registered files are checked even if unused. The browser runs the container and feature checks. Use the CLI for full validation. Use trusted assets only.

For each instance the exporter writes the validated bytes as a .glb.bin staging file to avoid editor auto-import. Godot reads them with GLTFDocument, saves owned descendants in main.tscn, reloads the scene and compares textured surface count, triangle count and world-space vertex bounds to the Three.js instance. The outer Node3D preserves the entity transform. Child naming, individual vertex correspondence, material appearance and exact pixel parity are outside these checks.

If a geometry comparison fails, check for loose vertices, degenerates and negative scales. Inspect input.json for expected bounds. Keep the failed export and report a minimal reproducible asset with both engine versions.
