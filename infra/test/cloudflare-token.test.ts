import { expect, test } from "vitest";
import { getProfile } from "../scripts/cloudflare-token";

test("reads --profile in both forms", () => {
  expect(getProfile(["--profile", "rajko"])).toBe("rajko");
  expect(getProfile(["--dry-run", "--profile=rajko"])).toBe("rajko");
  expect(getProfile(["--dry-run"])).toBeUndefined();
  expect(getProfile(["--profile"])).toBeUndefined();
});
