import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "data", "archive.json");
const targetDir = path.join(root, "public");
const target = path.join(targetDir, "archive.json");

mkdirSync(targetDir, { recursive: true });

if (!existsSync(source)) {
  writeFileSync(target, JSON.stringify({ generatedAt: null, items: [], sources: [] }));
} else {
  copyFileSync(source, target);
}
