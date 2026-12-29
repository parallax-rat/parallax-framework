import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PNG } from "pngjs";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { Box3, Vector3, type PerspectiveCamera } from "three";
import { compare } from "./compare";

export async function visual(
  dir: string,
  camera: PerspectiveCamera,
  nodes: {
    id: string;
    geometry?: { min: number[]; max: number[]; textured: number };
  }[],
) {
  const width = 960,
    height = 540;
  copyFileSync("tools/capture.gd", dir + "/capture.gd");
  execFileSync(
    process.env.GODOT_BIN || "godot",
    [
      "--path",
      dir,
      "--resolution",
      width + "x" + height,
      "--audio-driver",
      "Dummy",
      "--script",
      "res://capture.gd",
    ],
    { timeout: 180000, stdio: "inherit" },
  );
  const server = await preview({
    preview: { host: "127.0.0.1", port: 0, open: false },
  });
  try {
    const browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN,
      args: ["--enable-unsafe-swiftshader"],
    });
    try {
      const page = await browser.newPage({ viewport: { width, height } });
      page.on("pageerror", (e) => console.error(e));
      await page.goto(server.resolvedUrls!.local[0] + "?capture");
      await page
        .locator("canvas")
        .screenshot({ path: dir + "/three.png", timeout: 15000 });
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
  const [a, b] = ["three", "godot"].map((name) =>
    PNG.sync.read(readFileSync(dir + "/" + name + ".png")),
  );
  if ([a, b].some((img) => img.width !== width || img.height !== height))
    throw Error("Unexpected render size");
  const diff = new PNG({ width, height });
  const results = [
    { id: "frame", ...compare(a, b, diff, [0, 0, width, height], 0.025) },
  ];
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  for (const { id, geometry: g } of nodes) {
    if (!g?.textured) continue;
    const rect = new Box3();
    for (const x of [g.min[0], g.max[0]])
      for (const y of [g.min[1], g.max[1]])
        for (const z of [g.min[2], g.max[2]]) {
          const v = new Vector3(x, y, z).project(camera);
          if (v.z >= -1 && v.z <= 1) rect.expandByPoint(v);
        }
    const px = (x: number) => Math.round(((x + 1) * width) / 2);
    const py = (y: number) => Math.round(((1 - y) * height) / 2);
    const region = [
      Math.max(0, px(rect.min.x)),
      Math.max(0, py(rect.max.y)),
      Math.min(width, px(rect.max.x)),
      Math.min(height, py(rect.min.y)),
    ];
    results.push({ id, ...compare(a, b, diff, region, 0.08) });
  }
  writeFileSync(dir + "/diff.png", PNG.sync.write(diff));
  writeFileSync(dir + "/visual.json", JSON.stringify(results, null, 2));
  console.table(results);
  if (results.some((r) => !r.pass))
    throw Error("Visual comparison failed in " + dir);
}
