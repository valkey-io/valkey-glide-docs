import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "../lib/process.mjs";

const clientGem = "valkey-glide-rb";
const clientGemLine = /^gem "valkey-glide-rb".*$/m;
const infrastructure = { kind: FailureKind.infrastructure };

const versionScript = `
require "json"
require "valkey"
puts JSON.generate(version: Valkey::VERSION, gemPath: Gem.loaded_specs.fetch("${clientGem}").full_gem_path)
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

/** Loads the client and returns its version and install location. */
async function loadClient(context, environment) {
  const output = await context.run(
    "bundle",
    ["exec", "ruby", "-e", versionScript],
    { env: environment, capture: true },
  );
  return JSON.parse(output.split("\n").at(-1));
}

/** Checks syntax, loads the client, and runs each example in its own process. */
async function validate(context, environment, assertLoaded = () => {}) {
  const files = exampleFiles(context.projectDirectory);

  await checkSyntax(context, files);
  const loaded = await loadClient(context, environment);
  assertLoaded(loaded);
  context.reportVersion(clientGem, loaded.version);
  await context.runExamples(
    files.map((file) => ({
      name: file,
      command: "bundle",
      args: ["exec", "ruby", file],
      options: { env: environment },
    })),
  );
}

/** Installs the locked gems, then validates. */
async function release(context) {
  const environment = bundlerEnvironment(context);
  await context.run("bundle", ["install"], {
    ...infrastructure,
    env: environment,
  });
  await validate(context, environment);
}

async function gemFileVersion(context, gemFile) {
  return context.run(
    "ruby",
    [
      "-rrubygems/package",
      "-e",
      "puts Gem::Package.new(ARGV.first).spec.version",
      gemFile,
    ],
    { ...infrastructure, capture: true },
  );
}

/** Copies the checked-in Gemfile to workDirectory with the client pinned to the prepared version. */
function writeDevGemfile(context, version) {
  const checkedIn = readFileSync(
    path.join(context.projectDirectory, "Gemfile"),
    "utf8",
  );
  if (!clientGemLine.test(checkedIn)) {
    throw new CommandError(
      `Gemfile does not declare ${clientGem}`,
      FailureKind.infrastructure,
    );
  }
  const gemfile = path.join(context.workDirectory, "Gemfile");
  const declaration = `gem "${clientGem}", "= ${version}"`;
  writeFileSync(gemfile, checkedIn.replace(clientGemLine, declaration));
  rmSync(`${gemfile}.lock`, { force: true });
  return gemfile;
}

/** Installs the prepared gem into workDirectory, then resolves the project against it offline. */
async function dev(context) {
  const version = await gemFileVersion(context, context.clientPath);
  const gemHome = path.join(context.workDirectory, "gems");
  await context.run(
    "gem",
    ["install", context.clientPath, "--install-dir", gemHome, "--no-document"],
    { ...infrastructure, env: { GEM_HOME: gemHome } },
  );
  const environment = {
    BUNDLE_GEMFILE: writeDevGemfile(context, version),
    BUNDLE_APP_CONFIG: path.join(context.workDirectory, "bundle-config"),
    GEM_HOME: gemHome,
  };
  await context.run("bundle", ["install", "--local"], {
    ...infrastructure,
    env: environment,
  });
  await validate(context, environment, (loaded) => {
    if (loaded.gemPath.startsWith(gemHome + path.sep)) {
      return;
    }
    throw new CommandError(
      `Expected ${clientGem} ${version} from ${gemHome}, loaded ${loaded.version} from ${loaded.gemPath}`,
      FailureKind.validation,
    );
  });
}

/**
 * Validates examples/ruby against the locked RubyGems release of the client, or
 * in dev mode against a prepared gem installed into the work directory.
 */
export default {
  language: "ruby",
  release,
  dev,
};
