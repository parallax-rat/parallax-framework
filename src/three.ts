import * as T from "three";
import type { Game } from "./core";
export function assemble(game: Game, models = new Map<string, T.Group>()) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x101922);
  let camera!: T.PerspectiveCamera;
  const materials = new Map<string, T.Material>(
    Object.entries(game.materials).map(([k, color]) => [
      k,
      typeof color === "string"
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({
            color: color.color,
            metalness: color.metallic,
            roughness: color.roughness,
            emissive: color.emissive,
          }),
    ]),
  );
  for (const { id, position, rotation, components: c } of game.entities) {
    let node: T.Object3D;
    if ("Camera" in c)
      node = camera = new T.PerspectiveCamera(c.Camera.fov, 1, 0.05, 30000);
    else if ("PointLight" in c) {
      const l = c.PointLight;
      node = new T.PointLight(l.color, l.intensity, l.range);
      node.castShadow = l.shadows;
    } else if ("SpotLight" in c || "DirectionalLight" in c) {
      const l = "SpotLight" in c ? c.SpotLight : c.DirectionalLight;
      const light =
        "SpotLight" in c
          ? new T.SpotLight(
              l.color,
              l.intensity,
              c.SpotLight.range,
              T.MathUtils.degToRad(c.SpotLight.angle),
            )
          : new T.DirectionalLight(l.color, l.intensity);
      light.target.position.set(0, 0, -1);
      light.add(light.target);
      light.castShadow = l.shadows;
      node = light;
    } else if ("Model" in c) {
      const model = models.get(c.Model.asset);
      if (!model) throw Error("Model not loaded: " + id);
      node = new T.Group().add(model.clone());
    } else
      node = new T.Mesh(
        new T.BoxGeometry(...c.Box.size),
        materials.get(c.Box.material),
      );
    node.traverse((n) => {
      if (n instanceof T.Mesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    node.name = id;
    node.position.set(...position);
    const [x, y, z] = rotation.map(T.MathUtils.degToRad);
    node.rotation.set(x, y, z, "YXZ");
    scene.add(node);
  }
  if (game.environment)
    camera.add(
      new T.AmbientLight(game.environment.ambient, game.environment.intensity),
    );
  return { scene, camera };
}
