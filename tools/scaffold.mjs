import { writePuzzle } from "./puzzle.mjs";
import { writeStudio } from "./studio.mjs";
import { mkdirSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const id = process.argv[2];
if (!id || !/^[a-z][a-z0-9_]{0,62}$/.test(id))
  throw Error("Use a lowercase game_id");
const dir = join("..", id);
mkdirSync(dir);
for (const entry of [
  "src",
  "tools",
  "schemas",
  "game",
  ".agents",
  "docs",
  "index.html",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
  ".gitignore",
  "AGENTS.md",
  "CLAUDE.md",
  "LICENSE",
  "README.md",
  "CONTRIBUTING.md",
])
  cpSync(entry, join(dir, entry), { recursive: true });
const path = join(dir, "game/scene.json");
const data = JSON.parse(readFileSync(path, "utf8"));
data.id = id;
writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
if (process.argv[3] === "--studio") writeStudio(dir, id);
if (process.argv[3] === "--puzzle") writePuzzle(dir, id);
console.log("Created " + dir + " — enter that directory and run npm ci");
