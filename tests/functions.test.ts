import { describe, it, expect, vi, beforeEach } from "vitest";
import { memoryD1 } from "./d1";
import type { Env } from "../functions/_lib/types";
import { signActionToken, SEVEN_DAYS_SECONDS } from "../functions/_lib/tokens";
import { checkRateLimit } from "../functions/_lib/rate-limit";
import { deliverExcerpt } from "../functions/_lib/deliver";
import { onRequestPost as subscribe } from "../functions/api/subscribe";
import { onRequestGet as confirm } from "../functions/api/confirm";
import { onRequestGet as resubscribe } from "../functions/api/resubscribe";
import { onRequestGet as exportCsv } from "../functions/api/admin/export.csv";
import { onRequestGet as adminPage } from "../functions/admin/index";

vi.mock("../functions/_lib/email", () => ({ sendEmail: vi.fn() }));
vi.mock("../functions/_lib/deliver", () => ({
  deliverExcerpt: vi.fn(async () => true),
}));

const BOOK = "how-to-say-no";
const ADMIN = "admin@example.com";
let env: Env;
let db: ReturnType<typeof memoryD1>;

beforeEach(() => {
  vi.clearAllMocks();
  db = memoryD1();
  env = {
    DB: db,
    SITE_URL: "https://example.com",
    HMAC_SECRET: "test-secret",
    FROM_NAME: "Rajko Radivojac",
    MAILING_ADDRESS: "",
    ADMIN_EMAILS: ADMIN,
  } as unknown as Env;
});

// Pages Functions take one context object; the handlers only read these.
const call = (fn: unknown, request: Request, params = {}) =>
  (fn as (ctx: unknown) => Promise<Response>)({ request, env, params });

function addSubscriber(
  email: string,
  fields: { confirmed?: boolean; unsubscribed?: boolean; name?: string } = {},
): number {
  const row = db.sqlite
    .prepare(
      `INSERT INTO subscribers (email, name, unsubscribe_token, confirmed_at, unsubscribed_at)
       VALUES (?, ?, ?, ?, ?) RETURNING id`,
    )
    .get(
      email,
      fields.name ?? null,
      `tok-${email}`,
      fields.confirmed ? "2026-01-01" : null,
      fields.unsubscribed ? "2026-02-01" : null,
    ) as { id: number };
  return row.id;
}

const token = (action: "confirm" | "resubscribe", sid: number) =>
  signActionToken(
    {
      action,
      sid,
      book: BOOK,
      exp: Math.floor(Date.now() / 1000) + SEVEN_DAYS_SECONDS,
    },
    env.HMAC_SECRET,
  );

describe("subscribe", () => {
  it("answers the same for new, confirmed and unsubscribed emails", async () => {
    addSubscriber("confirmed@example.com", { confirmed: true });
    addSubscriber("gone@example.com", { confirmed: true, unsubscribed: true });

    const replies = await Promise.all(
      ["new@example.com", "confirmed@example.com", "gone@example.com"].map(
        async (email, i) => {
          const res = await call(
            subscribe,
            new Request("https://example.com/api/subscribe", {
              method: "POST",
              headers: { "CF-Connecting-IP": `10.0.0.${i}` },
              body: JSON.stringify({ email, book_slug: BOOK }),
            }),
          );
          return `${res.status} ${await res.text()}`;
        },
      ),
    );

    expect(new Set(replies).size).toBe(1);
  });
});

describe("confirm and resubscribe links", () => {
  it("send the excerpt once, however often the confirm link is clicked", async () => {
    const sid = addSubscriber("reader@example.com");
    db.sqlite
      .prepare(
        "INSERT INTO excerpt_requests (subscriber_id, book_slug) VALUES (?, ?)",
      )
      .run(sid, BOOK);
    const url = `https://example.com/api/confirm?token=${encodeURIComponent(await token("confirm", sid))}`;

    await call(confirm, new Request(url));
    await call(confirm, new Request(url));

    expect(deliverExcerpt).toHaveBeenCalledTimes(1);
  });

  it("send the excerpt once, however often the resubscribe link is clicked", async () => {
    const sid = addSubscriber("back@example.com", {
      confirmed: true,
      unsubscribed: true,
    });
    const url = `https://example.com/api/resubscribe?token=${encodeURIComponent(await token("resubscribe", sid))}`;

    await call(resubscribe, new Request(url));
    await call(resubscribe, new Request(url));

    expect(deliverExcerpt).toHaveBeenCalledTimes(1);
  });
});

describe("checkRateLimit", () => {
  it("allows 5 requests per window, then blocks until it resets", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-19T12:00:00Z") });
    try {
      const results = [];
      for (let i = 0; i < 6; i++)
        results.push(await checkRateLimit(db, "1.2.3.4", "subscribe"));
      expect(results).toEqual([true, true, true, true, true, false]);

      vi.setSystemTime(new Date("2026-12-19T12:11:00Z"));
      expect(await checkRateLimit(db, "1.2.3.4", "subscribe")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("admin", () => {
  const adminRequest = (path: string) =>
    new Request(`https://example.com${path}`, {
      headers: { "Cf-Access-Authenticated-User-Email": ADMIN },
    });

  it("exports formula-looking names as plain text", async () => {
    addSubscriber("f@example.com", { name: '=HYPERLINK("https://x")' });

    const res = await call(exportCsv, adminRequest("/api/admin/export.csv"));
    const csv = await res.text();

    expect(csv).toContain(`"'=HYPERLINK(""https://x"")"`);
  });

  it("keeps subscriber emails out of the dashboard's script code", async () => {
    const res = await call(adminPage, adminRequest("/admin"));
    const html = await res.text();

    expect(html).toContain(
      `data-email="'+esc(r.email)+'" onclick="del('+r.id+',this.dataset.email)"`,
    );
    const escSource = html.match(/const esc = (.*);\n/)?.[1];
    const esc = (0, eval)(escSource!) as (s: string) => string;
    expect(esc("a'b\"<c>")).toBe("a&#39;b&quot;&lt;c&gt;");
  });
});
