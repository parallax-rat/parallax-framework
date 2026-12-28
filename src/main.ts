import { WebGLRenderer } from "three";
import data from "../game/scene.json";
import { parse } from "./core";
import { assemble } from "./three";
try {
  const { scene, camera } = assemble(parse(data));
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
