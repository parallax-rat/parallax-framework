import { WebGLRenderer, ACESFilmicToneMapping, LinearToneMapping } from "three";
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
  renderer.shadowMap.enabled = game.entities.some(({ components: c }) =>
    Object.values(c).some((v) => "shadows" in v && v.shadows),
  );
  if (game.environment) {
    renderer.toneMapping =
      game.environment.toneMapping === "aces"
        ? ACESFilmicToneMapping
        : LinearToneMapping;
    renderer.toneMappingExposure = game.environment.exposure;
  }
  document.body.append(renderer.domElement);
  function draw() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  draw();
  if (game.gameplay && !new URLSearchParams(location.search).has("capture"))
    (await import("./browser-play")).start(game, scene, camera, renderer);
  window.addEventListener("resize", draw);
} catch (e) {
  document.body.textContent = String(e);
  throw e;
}
