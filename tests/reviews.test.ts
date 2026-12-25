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
const scanned = published.filter(
  (r) => r.publication!.coverImage && r.publication!.scanImage,
);

describe("book reviews data", () => {
  it("gives every review at least one quote", () => {
    for (const r of reviews)
      expect(r.quotes.length, r.author).toBeGreaterThan(0);
  });

  it("points publication images at real files", () => {
    for (const { publication } of scanned) {
      for (const src of [publication!.coverImage!, publication!.scanImage!]) {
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

  it("shows every publication's name and issue", () => {
    for (const { publication } of published) {
      expect(html).toContain(`Featured in ${escape(publication!.name)}`);
      expect(html).toContain(escape(publication!.issue));
    }
  });

  it("links a scan only where one exists", () => {
    expect(scanned.length).toBeGreaterThan(0);
    const scanLinks = html.match(/data-scan-src="/g)?.length ?? 0;
    expect(scanLinks).toBe(scanned.length * 2);
    for (const { publication } of scanned) {
      expect(html).toContain(`src="${publication!.coverImage}"`);
      expect(html).toContain(`data-scan-src="${publication!.scanImage}"`);
    }
    expect(html).toContain('id="review-scan-modal"');
  });
});
