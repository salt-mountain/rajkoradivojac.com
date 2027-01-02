import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { books, bookSections } from "../src/data/books";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const indexPath = join(ROOT, "dist", "index.html");
const html = existsSync(indexPath) ? readFileSync(indexPath, "utf8") : "";
const sectionAt = (title: string) =>
  html.indexOf(`>${title.replaceAll("'", "&#39;")}</h3>`);

describe("book sections", () => {
  it("lists every book exactly once", () => {
    const listed = bookSections.flatMap((s) => s.books.map((b) => b.id));
    expect(listed.sort()).toEqual(books.map((b) => b.id).sort());
  });

  it("puts books in development first", () => {
    const first = bookSections[0];
    expect(first.title).toBe("Coming Soon");
    expect(first.books.every((b) => b.inDevelopment)).toBe(true);
  });

  it("orders homepage sections like the data", () => {
    const at = bookSections.map((s) => sectionAt(s.title));
    expect(
      at.every((i) => i > -1),
      JSON.stringify(at),
    ).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it("points Explore Books at the first book", () => {
    const button = html.match(/href="#([^"]+)"[^>]*>\s*Explore Books/);
    expect(button?.[1]).toBe(bookSections[0].books[0].id);
  });

  it("shows the notify button, not buy links, for upcoming books", () => {
    for (const book of bookSections[0].books) {
      const start = html.indexOf(`id="${book.id}"`);
      const section = html.slice(start, html.indexOf("</section>", start));
      const label = (book.statusLabel ?? "Currently in Development").replaceAll(
        "'",
        "&#39;",
      );
      expect(section).toContain(label);
      expect(section).toContain("Get Notified When Available");
    }
  });
});
