import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { activePalette, palettes } from "../src/data/palette";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(ROOT, "src", "styles", "global.css"), "utf8");
const DIST = join(ROOT, "dist");

const themeBlock = css.match(/@theme\s*\{([^}]*)\}/)?.[1] ?? "";
const tokens = [
  ...themeBlock.matchAll(/--color-[\w-]+:\s*var\(--([\w-]+)\)/g),
].map((m) => m[1]);

function paletteBlock(name: string) {
  const re = new RegExp(`\\[data-palette="${name}"\\]\\s*\\{([^}]*)\\}`);
  return css.match(re)?.[1];
}

describe("color palettes", () => {
  it("maps theme colors to palette variables", () => {
    expect(tokens.length).toBeGreaterThan(0);
  });

  it.each(palettes)("%s defines every palette variable", (name) => {
    const block = paletteBlock(name);
    expect(block, `missing [data-palette="${name}"]`).toBeDefined();
    const defined = [...block!.matchAll(/--([\w-]+):/g)].map((m) => m[1]);
    expect(defined.sort()).toEqual([...tokens].sort());
  });

  it("applies the active palette to every built page", () => {
    const pages = readdirSync(DIST, { recursive: true })
      .map(String)
      .filter((f) => f.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(0);
    for (const page of pages) {
      const html = readFileSync(join(DIST, page), "utf8");
      expect(html, page).toContain(`data-palette="${activePalette}"`);
    }
  });

  it("is built", () => {
    expect(existsSync(DIST)).toBe(true);
  });
});
