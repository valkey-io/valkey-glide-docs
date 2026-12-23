import { readdirSync } from "node:fs";
import path from "node:path";
import { FailureKind } from "../lib/process.mjs";

const clientGem = "valkey-glide-rb";
const infrastructure = { kind: FailureKind.infrastructure };

const versionScript = `
require "valkey"
puts Valkey::VERSION
`;

function exampleFiles(projectDirectory) {
  return readdirSync(projectDirectory)
    .filter((file) => file.endsWith(".rb"))
    .sort();
}

async function checkSyntax(context, files) {
  for (const file of files) {
    await context.run("ruby", ["-c", file]);
  }
}

function bundlerEnvironment(context) {
  return {
    BUNDLE_GEMFILE: path.join(context.projectDirectory, "Gemfile"),
    BUNDLE_APP_CONFIG: path.join(context.workDirectory, "bundle-config"),
    BUNDLE_PATH: path.join(context.workDirectory, "bundle"),
    BUNDLE_FROZEN: "true",
  };
}

/** Installs the locked gems, checks syntax, and runs each example in its own process. */
async function release(context) {
  const environment = bundlerEnvironment(context);
  const files = exampleFiles(context.projectDirectory);

  await context.run("bundle", ["install"], {
    ...infrastructure,
    env: environment,
  });
  await checkSyntax(context, files);
  const version = await context.run(
    "bundle",
    ["exec", "ruby", "-e", versionScript],
    { env: environment, capture: true },
  );
  context.reportVersion(clientGem, version);
  await context.runExamples(
    files.map((file) => ({
      name: file,
      command: "bundle",
      args: ["exec", "ruby", file],
      options: { env: environment },
    })),
  );
}

/** Validates examples/ruby against the locked RubyGems release of the client. */
export default {
  language: "ruby",
  release,
};
