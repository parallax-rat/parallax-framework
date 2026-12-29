# Lighting studio · experimental profile

[Guide](guide.md) · [GLB import](models.md) · [Visual checks](visual.md)

## Reproduce the comparison

From a clean checkout with Node 24, Godot 4.8 and Chromium available, run the commands below. The optional flag creates a new sibling with a studio scene and a generated four-map GLB. The standard scaffold still creates Relay.

```sh
npm ci
npm run scaffold -- light_lab --studio
cd ../light_lab
npm ci
npm run dev
```

Look for cool light on the left, a warm spot on the right, two emissive strips and the floating beacon. Stop the server. Follow the [browser setup](visual.md) or set CHROME_BIN to your browser executable.

```sh
npm run check
npm run audit
npm run export:godot
npm run test:visual
```

Expect 13 entities. Open the printed project.godot, then run main.tscn. Compare the screenshots from the same export. Switch environment.toneMapping in game/scene.json from linear to aces and run the visual command again. The studio needs Godot Forward+ with a working graphics driver. On Linux CI we use Mesa software Vulkan and Xvfb. The unlit sample retains Compatibility.

## Authoring lights

Set the top-level version to 1.2.0. Add this entity to entities, giving it a unique ID.

```json
{
  "id": "key",
  "position": [2, 3, 2],
  "rotation": [-35, 45, 0],
  "components": {
    "SpotLight": {
      "color": "#ff7644",
      "intensity": 12,
      "range": 7,
      "angle": 27,
      "shadows": true
    }
  }
}
```

| Component | Godot node | Required parameters |
|---|---|---|
| DirectionalLight | DirectionalLight3D | color, intensity, shadows |
| PointLight | OmniLight3D | color, intensity, shadows, range |
| SpotLight | SpotLight3D | color, intensity, shadows, range, angle |

Colors are sRGB hex. Intensity ranges from 0 to 10000. Range is 0.1 to 10000 meters. Angle is the cone half-angle in degrees from 1 to 89. Directional and spot emit along local negative Z, using the same YXZ rotation convention as cameras. All meshes can cast shadows. A light's shadows flag controls its own map. Large scenes may need custom shadow frusta.

## Environment and materials

Merge these fields into the root, preserving existing material IDs.

```json
{
  "environment": {
    "ambient": "#9bb4de",
    "intensity": 0.45,
    "toneMapping": "linear",
    "exposure": 1
  },
  "materials": {
    "brass": {
      "color": "#df964d",
      "metallic": 0.65,
      "roughness": 0.32,
      "emissive": "#000000"
    }
  }
}
```

Use brass as a Box material. String colors remain unlit. Both scalar surface factors range from zero to one. Emissive surfaces are self-lit and do not illuminate neighboring geometry. Ambient is a constant color with intensity 0–100. Exposure is a multiplier from 0.01 to 20. Available curves are linear and aces. Use an environment and a light when previewing PBR assets. HDR panoramas, image-based reflections and baked GI remain outside this profile.

Static opaque GLBs can carry base color, packed roughness (green) and metallic (blue), tangent-space normals, occlusion and emissive maps. Use embedded PNG or JPEG with UV0. Supply vertex normals for normal maps and author tangents for reproducibility. The studio uses explicit tangents. Set emissiveFactor above zero to see emission. The loader still rejects animation, skinning, external files, transparency, compressed extensions and secondary texture coordinates for these maps.

## Conversion and limitations

The Three.js adapter uses MeshStandardMaterial for lit boxes. Godot uses StandardMaterial3D. Each engine loads the same GLB. Reload checks compare per-surface map presence, triangle counts, bounds, light properties, environment settings and box parameters. They cannot prove that every texel or material factor is identical.

The experimental conversion divides light and ambient intensity by π for Forward+, sets local attenuation to 2 for inverse-square falloff and uses a spot edge attenuation of 0.001. ACES uses a Godot white point of 16 to avoid normalizing highlights at 1. These are renderer-specific settings. They are not calibrated photometric measurements. Expect different highlights and shadow edges on other assets. Test your own scene before adopting it.

The same limits apply to both examples. More than 2.5% differing frame pixels or 8% in any tested model crop fails the comparison. A differing pixel has an RGB channel delta above 24. Blank or undersized regions also fail. Never change limits to clear a failed comparison. Keep the images and isolate lighting, normals, color space and tone mapping one at a time.
