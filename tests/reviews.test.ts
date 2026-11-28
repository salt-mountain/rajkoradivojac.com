import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { books } from "../src/data/books";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(ROOT, "dist", "index.html");
const html = existsSync(indexPath) ? readFileSync(indexPath, "utf8") : "";

// Astro escapes text the same way.
const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const reviews = books.flatMap((b) => b.reviews ?? []);
const published = reviews.filter((r) => r.publication);

describe("book reviews data", () => {
  it("gives every review at least one quote", () => {
    for (const r of reviews)
      expect(r.quotes.length, r.author).toBeGreaterThan(0);
  });

  it("points publication images at real files", () => {
    for (const { publication } of published) {
      for (const src of [publication!.coverImage, publication!.scanImage]) {
        expect(existsSync(join(ROOT, "public", src)), src).toBe(true);
      }
    }
  });
});

describe("book reviews on the homepage", () => {
  it("is built", () => {
    expect(existsSync(indexPath), indexPath).toBe(true);
  });

  it("shows every review's author and quotes", () => {
    for (const r of reviews) {
      expect(html).toContain(escape(r.author));
      for (const q of r.quotes) expect(html).toContain(escape(q));
    }
  });

  it("shows publication reviews with cover and full-review link", () => {
    expect(published.length).toBeGreaterThan(0);
    for (const { publication } of published) {
      expect(html).toContain(`Featured in ${publication!.name}`);
      expect(html).toContain(`src="${publication!.coverImage}"`);
      expect(html).toContain(`data-scan-src="${publication!.scanImage}"`);
    }
    expect(html).toContain('id="review-scan-modal"');
  });
});
