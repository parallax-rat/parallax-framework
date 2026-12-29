import { build } from "vite";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const { output } = await build({
  build: {
    write: false,
    assetsInlineLimit: () => true,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const js = output.filter((item) => item.type === "chunk");
if (
  js.length !== 1 ||
  output.some((item) => item.type === "asset" && item.fileName !== "index.html")
)
  throw Error("Unexpected external bundle dependency");
const html = readFileSync("index.html", "utf8").replace(
  '<script type="module" src="/src/main.ts"></script>',
  () =>
    '<script type="module">' +
    js[0].code.replace(/<\/script/gi, "<\\/script") +
    "</script>",
);
mkdirSync("dist", { recursive: true });
writeFileSync("dist/standalone.html", html);
