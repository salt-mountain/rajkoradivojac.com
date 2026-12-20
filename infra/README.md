# infra — AWS SES infrastructure (CDK)

CDK app that provisions the AWS-side email infrastructure for rajkoradivojac.com.

> Step-by-step account setup (IAM/`aws login`/Secrets Manager) and the SES
> production-access + DNS runbook are kept in local-only notes under `../ops/`
> (gitignored — not part of this public repo).

## What it creates (`lib/email-stack.ts`)

- **SES domain identity** for `rajkoradivojac.com` with **Easy DKIM (2048-bit)**.
- **Custom MAIL FROM** domain `mail.rajkoradivojac.com` (better deliverability).
- **Configuration set** `rajko-mail` — reputation metrics on, sending enabled,
  bounce/complaint suppression at the config-set level, TLS required.
- **SNS topics** `ses-bounces` and `ses-complaints`, wired via event destinations
  (BOUNCE/REJECT/DELIVERY → bounces, COMPLAINT → complaints).
- **IAM sender user** `RajkoEmailSender`, scoped to `ses:SendEmail`/`ses:SendRawEmail`
  on the verified identity + configuration set, from `noreply@` only. **No access key in CDK** — mint it
  once with `scripts/create-access-key.sh` and store it as a Wrangler secret.

The sender user is named with a `RajkoEmail` prefix on purpose: the `rajko-developer`
IAM user's inline policy grants IAM management only on `RajkoEmail*` resources.

## Prerequisites

- AWS CLI v2 (≥ 2.32.0) + an active `aws login` session (`AWS_PROFILE=rajko`).
- Bun (runs the TypeScript CDK app and scripts directly). The AWS CDK CLI is a
  local devDependency — no global install needed.
- `bun install` in this directory.

## Usage

```bash
bun install

# Validate locally (no AWS calls):
bun run synth

# One-time per account/region:
bunx cdk bootstrap aws://<ACCOUNT_ID>/us-east-1

# Review, then deploy (writes cdk-outputs.json):
bun run diff
bun run deploy

# Create Cloudflare DNS records from the deploy outputs:
CLOUDFLARE_ZONE_ID=<zone-id> bun run apply-dns
#   add --dry-run to preview

# Mint the sender access key (once) and store as Wrangler secrets:
bash scripts/create-access-key.sh
```

## Config

Context values live in `cdk.json` (`domainName`, `mailFromSubdomain`, `region`).
The DNS scripts take the zone id, which is not a secret, from the
`CLOUDFLARE_ZONE_ID` environment variable. The Cloudflare API token is in AWS
Secrets Manager (`rajko/cloudflare-api-token`), and both scripts read it through
the AWS CLI at runtime (`scripts/cloudflare-token.ts`).
