import { WebGLRenderer } from "three";
import data from "../game/scene.json";
import { parse } from "./core";
import { assemble } from "./three";
import { loadModels } from "./models";
const urls = import.meta.glob("../game/models/*.glb", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;
try {
  const game = parse(data);
  const { scene, camera } = assemble(
    game,
    await loadModels(game, async (file) => {
      const url = urls["../game/models/" + file];
      if (!url) throw Error("Missing " + file);
      return new Uint8Array(await (await fetch(url)).arrayBuffer());
    }),
  );
  const renderer = new WebGLRenderer({ antialias: true });
  document.body.append(renderer.domElement);
  function draw() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  draw();
  window.addEventListener("resize", draw);
} catch (e) {
  document.body.textContent = String(e);
  throw e;
}
