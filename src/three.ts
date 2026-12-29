import * as T from "three";
import type { Game } from "./core";
export function assemble(game: Game, models = new Map<string, T.Group>()) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x101922);
  let camera!: T.PerspectiveCamera;
  const materials = new Map(
    Object.entries(game.materials).map(([k, color]) => [
      k,
      new T.MeshBasicMaterial({ color }),
    ]),
  );
  for (const { id, position, rotation, components: c } of game.entities) {
    let node: T.Object3D;
    if ("Camera" in c)
      node = camera = new T.PerspectiveCamera(c.Camera.fov, 1, 0.05, 30000);
    else if ("Model" in c) {
      const model = models.get(c.Model.asset);
      if (!model) throw Error("Model not loaded: " + id);
      node = new T.Group().add(model.clone());
    } else
      node = new T.Mesh(
        new T.BoxGeometry(...c.Box.size),
        materials.get(c.Box.material),
      );
    node.name = id;
    node.position.set(...position);
    const [x, y, z] = rotation.map(T.MathUtils.degToRad);
    node.rotation.set(x, y, z, "YXZ");
    scene.add(node);
  }
  return { scene, camera };
}
