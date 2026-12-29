import type { Scene, PerspectiveCamera, WebGLRenderer } from "three";
import { session } from "./play";
import type { Game } from "./core";
export function start(
  game: Game,
  scene: Scene,
  camera: PerspectiveCamera,
  renderer: WebGLRenderer,
) {
  const sim = session(game),
    g = game.gameplay!,
    keys = new Set<string>();
  const slot = "parallax/v1/" + game.id,
    canvas = renderer.domElement;
  const ui = document.createElement("div");
  ui.innerHTML = `<style>
 #relay{position:fixed;inset:0;color:#f1ffff;font:600 clamp(12px,1.15vw,17px) system-ui;pointer-events:none;text-shadow:0 1px 4px #08121b;background:radial-gradient(ellipse at center,transparent 58%,#05101955)}
 #relay header{display:flex;justify-content:space-between;margin:3vw}
 #relay b{display:block;color:#72f4dd;font:700 .8em monospace;letter-spacing:.2em;margin-bottom:.6em}
 #relay footer,#relay aside{position:absolute;left:50%;transform:translateX(-50%);text-align:center;padding:.85em 1.3em;background:#081722e8;border:1px solid #42636b;border-radius:.45em}
 #relay footer{bottom:4%;font-weight:400;font-size:.86em;width:max-content;max-width:90%;white-space:normal}
 #relay aside{bottom:20%;color:#ffdc8e}
 #relay i{position:absolute;top:50%;left:50%;border:2px solid white;border-radius:50%}
 </style><header><section><b>RELAY   /   02</b><span></span></section><section><b>INVENTORY</b><span></span></section></header><i></i><aside></aside><footer>Click to look　 WASD move　 ← → turn　 E use　 F save　 R load　 N restart　 Esc release</footer>`;
  ui.id = "relay";
  document.body.append(ui);
  const [objective, items] = ui.querySelectorAll("span"),
    prompt = ui.querySelector("aside")!;
  let audio: AudioContext | undefined,
    notice = "",
    until = 0;
  function message(s: string) {
    notice = s;
    until = performance.now() + 1300;
  }
  function enable() {
    audio ??= new AudioContext();
    void audio.resume();
  }
  canvas.onclick = () => {
    enable();
    void canvas.requestPointerLock();
  };
  function sound(result: NonNullable<ReturnType<typeof sim.use>>) {
    if (!audio) return;
    const { event, o } = result,
      s = sim.state;
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      pan = audio.createPanner();
    const dx = o.x - s.x,
      dz = o.z - s.z,
      t = audio.currentTime;
    pan.setPosition(
      dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw),
      0,
      dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw),
    );
    osc.frequency.value =
      event === "locked" ? 98 : event === "pickup" ? 850 : 190;
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(gain).connect(pan).connect(audio.destination);
    osc.start();
    osc.stop(t + 0.18);
  }
  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "KeyE") {
      enable();
      const hit = sim.use();
      if (hit) {
        sound(hit);
        message(
          hit.event === "locked"
            ? "Locked · find " + ("requires" in hit.o.a ? hit.o.a.requires : "")
            : hit.event === "open"
              ? "Door unlocked"
              : "Collected " + hit.o.id,
        );
      }
    }
    if (e.code === "KeyN") {
      sim.restart();
      message("Restarted");
    }
    try {
      if (e.code === "KeyF") {
        localStorage.setItem(slot, sim.save());
        message("Checkpoint saved");
      }
      if (e.code === "KeyR") {
        const raw = localStorage.getItem(slot);
        if (raw) sim.restore(raw);
        message(raw ? "Checkpoint restored" : "No checkpoint");
      }
    } catch {
      message("Checkpoint unavailable");
    }
  });
  window.onkeyup = (e) => {
    keys.delete(e.code);
  };
  window.onblur = () => keys.clear();
  window.onmousemove = (e) => {
    if (document.pointerLockElement === canvas) {
      sim.state.yaw -= e.movementX * 0.0025;
      sim.state.pitch = Math.max(
        -1.45,
        Math.min(1.45, sim.state.pitch - e.movementY * 0.0025),
      );
    }
  };
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const axis = (a: string, b: string) =>
      Number(keys.has(a)) - Number(keys.has(b));
    const s = sim.state;
    s.yaw += axis("ArrowLeft", "ArrowRight") * dt * 2;
    const x = axis("KeyD", "KeyA"),
      z = axis("KeyS", "KeyW"),
      step = (g.speed * dt) / Math.max(1, Math.hypot(x, z));
    sim.move(
      (x * Math.cos(s.yaw) + z * Math.sin(s.yaw)) * step,
      (z * Math.cos(s.yaw) - x * Math.sin(s.yaw)) * step,
    );
    camera.position.x = s.x;
    camera.position.z = s.z;
    camera.rotation.y = s.yaw;
    camera.rotation.x = s.pitch;
    for (const id of Object.keys(g.actors))
      scene.getObjectByName(id)!.visible =
        !s.inventory.includes(id) && !s.opened.includes(id);
    const target = sim.target();
    items.textContent = s.inventory.join(" · ") || "Empty";
    objective.textContent = s.complete
      ? "Route complete"
      : s.opened.length
        ? "Cross the mint threshold"
        : s.inventory.length
          ? "Unlock the hatch"
          : "Find the gold badge";
    prompt.textContent =
      now < until
        ? notice
        : s.complete
          ? "Exit reached · N to replay"
          : target
            ? "E  /  " +
              (target.a.type === "pickup" ? "Collect " : "Use ") +
              target.id
            : "";
    prompt.hidden = !prompt.textContent;
    renderer.render(scene, camera);
  });
}
