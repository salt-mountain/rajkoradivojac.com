import { readFileSync } from "node:fs";
import { App } from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";
import { expect, test } from "vitest";
import { EmailStack } from "../lib/email-stack";

const template = Template.fromStack(
  new EmailStack(new App(), "Test", {
    domainName: "rajkoradivojac.com",
    mailFromSubdomain: "mail",
    configurationSetName: "rajko-mail",
  }),
);

test("sender may only send, only as FROM_EMAIL", () => {
  const policies = Object.values(
    template.findResources("AWS::IAM::Policy", {
      Properties: { Users: [Match.anyValue()] },
    }),
  );
  expect(policies).toHaveLength(1);

  const statements = policies[0].Properties.PolicyDocument.Statement;
  expect(statements).toHaveLength(1);
  expect(statements[0].Effect).toBe("Allow");
  expect(statements[0].Action).toEqual(["ses:SendEmail", "ses:SendRawEmail"]);
  expect(statements[0].Resource).toHaveLength(2);

  const from = readFileSync("wrangler.toml", "utf8").match(
    /^FROM_EMAIL = "([^"]+)"/m,
  )?.[1];
  expect(statements[0].Condition).toEqual({
    StringEquals: { "ses:FromAddress": from },
  });
});
