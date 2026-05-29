import { access } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const sample = join(root, "data", "mock-erp", "11403695190.json");

try {
  await access(sample);
  console.log("Mock catalog is present:", sample);
} catch {
  console.error("Mock catalog is missing:", sample);
  process.exitCode = 1;
}
