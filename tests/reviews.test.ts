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
const covers = published.flatMap((r) => r.publication!.coverImage ?? []);
const scans = published.flatMap((r) => r.publication!.scanImage ?? []);

describe("book reviews data", () => {
  it("gives every review at least one quote", () => {
    for (const r of reviews)
      expect(r.quotes.length, r.author).toBeGreaterThan(0);
  });

  it("points publication images at real files", () => {
    for (const src of [...covers, ...scans]) {
      expect(existsSync(join(ROOT, "public", src)), src).toBe(true);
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

  it("shows every publication's name and issue", () => {
    for (const { publication } of published) {
      expect(html).toContain(`Featured in ${escape(publication!.name)}`);
      expect(html).toContain(escape(publication!.issue));
    }
  });

  it("shows every cover, linking only to real scans", () => {
    expect(covers.length).toBeGreaterThan(scans.length);
    for (const src of covers) expect(html).toContain(`src="${src}"`);
    const linked = [...html.matchAll(/data-scan-src="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(new Set(linked)).toEqual(new Set(scans));
    expect(html).toContain('id="review-scan-modal"');
  });
});
