import { execFileSync } from "node:child_process";

const SECRET_ID = "rajko/cloudflare-api-token";

export function getProfile(argv: string[]): string | undefined {
  const eq = argv.find((a) => a.startsWith("--profile="));
  if (eq) return eq.split("=")[1];
  const idx = argv.indexOf("--profile");
  if (idx !== -1 && argv[idx + 1]) return argv[idx + 1];
  return undefined;
}

export function getCloudflareToken(profile?: string): string {
  const args = [
    "secretsmanager",
    "get-secret-value",
    "--secret-id",
    SECRET_ID,
    "--query",
    "SecretString",
    "--output",
    "text",
  ];
  if (profile) args.push("--profile", profile);
  try {
    return execFileSync("aws", args, { encoding: "utf8" }).trim();
  } catch (e) {
    throw new Error(
      `Failed to read ${SECRET_ID} from Secrets Manager via the AWS CLI. ` +
        `Is your \`aws login\` session active? Underlying error: ${(e as Error).message}`,
    );
  }
}
