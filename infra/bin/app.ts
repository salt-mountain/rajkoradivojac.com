#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { EmailStack } from "../lib/email-stack";

const app = new cdk.App();

// Values come from cdk.json context.
const domainName = app.node.getContext("domainName");
const mailFromSubdomain = app.node.getContext("mailFromSubdomain");
const region = app.node.getContext("region");
const account = process.env.CDK_DEFAULT_ACCOUNT;

new EmailStack(app, "RajkoEmailStack", {
  // account is undefined during offline `cdk synth` (env-agnostic) and populated
  // from the active session during `cdk deploy`.
  env: { account, region },
  description:
    "SES domain identity, Easy DKIM, custom MAIL FROM, configuration set, " +
    "SNS bounce/complaint topics, and a scoped sender IAM user for rajkoradivojac.com.",
  domainName,
  mailFromSubdomain,
  configurationSetName: "rajko-mail",
});

app.synth();
