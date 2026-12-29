# Comparing the preview to a native render

Run this check after changing the camera, materials, model loader or exporter. The command builds a production preview, runs structural verification, then captures the same camera in a browser and a windowed Godot process. No AI or third-party render service is needed.

## Set up once

Install the [normal prerequisites](guide.md) and run npm ci including development dependencies. For a dedicated browser run the following from the repository root.

```sh
npx playwright-core install chromium --only-shell
npm run test:visual
```

Alternatively point CHROME_BIN at an installed Chrome or Chromium executable. On Windows PowerShell, for example, use the following if Chrome is in the default system location.

```powershell
$env:CHROME_BIN = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:visual
```

Godot needs an actual graphics context. On a Linux machine without a display, install Xvfb, xauth and Mesa software rendering libraries, then run the following.

```sh
LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s "-screen 0 1280x720x24" npm run test:visual
```

The browser uses software WebGL. Only run this on trusted project content. The preview server binds to loopback. The command starts a fresh export and leaves previous folders intact.

## Read the results

Open the newly printed builds folder or download render-comparison from the GitHub Actions summary. CI retains the images and metrics for 14 days.

| File | Contents |
| --- | --- |
| three.png | Chromium canvas at 960 × 540 |
| godot.png | Native viewport after four frames |
| diff.png | Largest absolute RGB channel difference in magenta |
| visual.json | Pixel counts, fraction changed, limits and pass flags per region |

A pixel counts as changed when any channel differs by more than 24 on a 0–255 scale. The full frame allows up to 2.5% changed pixels. Each textured model gets a separate crop around its projected world-space bounding box with an 8% limit. This prevents a small missing texture from hiding in a large room. These are initial tolerances for Relay, chosen to accommodate rasterization at edges. They are independent of structural checks.

The check fails on a size mismatch, fewer than 64 pixels in a region, or too little contrast in the reference crop. Keep each test model visible and away from the near plane. An off-screen model may fail even if correctly exported. The crop includes background and occluders. Matching images cannot prove hidden surfaces or UVs are correct. Compare the screenshots manually before changing thresholds.

The beacon uses a deliberately asymmetric texture. Check for orange above, pink below and blue on the right. To regenerate the sample PNG-based GLB from the untextured fixture, run `node tools/texture-fixture.mjs` in a clean framework checkout. This replaces game/models/beacon.glb. The tests also generate a JPEG in memory and simulate a missing local texture.

If both images are shifted, check viewport scaling and camera aspect. For a bright object-shaped difference, check UV0, image orientation and color space. For blank frames check WebGL 2, the display server, GPU support and any browser errors printed in the terminal. Native headless validation remains available through npm run export:godot.
