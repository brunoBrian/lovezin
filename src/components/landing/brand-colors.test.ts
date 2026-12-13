import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const LANDING_DIR = join(ROOT, "src/components/landing");

const BANNED = [
  "#FAF6F0",
  "#FBF8F3",
  "#F5EEE2",
  "#F0E8DC",
  "#231B15",
  "#1C1917",
  "#5C4D42",
  "#E5D9C8",
  "#D4C4AE",
  "#C4B9A8",
  "#C4B49E",
];

const BANNED_RGBA = ["229,217,200", "250,246,240", "246,240,228"];

function landingFiles(): string[] {
  const components = readdirSync(LANDING_DIR)
    .filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .map((f) => join(LANDING_DIR, f));
  return [join(ROOT, "src/app/page.tsx"), ...components];
}

describe("cores da marca na landing", () => {
  it("não usa as cores fixas antigas", () => {
    const found: string[] = [];
    for (const file of landingFiles()) {
      const source = readFileSync(file, "utf8").toLowerCase();
      const compact = source.replace(/\s+/g, "");
      for (const triplet of BANNED_RGBA) {
        if (compact.includes(triplet)) {
          found.push(`${file.replace(ROOT + "/", "")}: rgba(${triplet})`);
        }
      }
      for (const color of BANNED) {
        if (source.includes(color.toLowerCase())) {
          found.push(`${file.replace(ROOT + "/", "")}: ${color}`);
        }
      }
    }
    expect(found, `Cores antigas encontradas:\n${found.join("\n")}`).toEqual([]);
  });
});
