import { cpSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { FailureKind } from "../lib/process.mjs";

const clientPackage = "@valkey/valkey-glide";
const infrastructure = { kind: FailureKind.infrastructure };
const scenarioExtensions = new Set([".js", ".cjs", ".mjs"]);

function binary(directory, name) {
  return path.join(directory, "node_modules", ".bin", name);
}

function installedClientVersion(directory) {
  const manifestPath = path.join(
    directory,
    "node_modules",
    clientPackage,
    "package.json",
  );
  return JSON.parse(readFileSync(manifestPath, "utf8")).version;
}

function scenarioFiles(outputDirectory) {
  return readdirSync(outputDirectory, { recursive: true })
    .filter((file) => scenarioExtensions.has(path.extname(file)))
    .filter((file) => !file.split(path.sep).includes("support"))
    .sort();
}

/** Type-checks, compiles, and runs every scenario in a directory whose dependencies are installed. */
async function validate(context, directory) {
  const typescript = binary(directory, "tsc");
  const outputDirectory = path.join(directory, "dist");
  const options = { cwd: directory };

  context.reportVersion(clientPackage, installedClientVersion(directory));
  rmSync(outputDirectory, { recursive: true, force: true });
  await context.run(typescript, ["--noEmit"], options);
  await context.run(typescript, ["--outDir", outputDirectory], options);
  await context.runExamples(
    scenarioFiles(outputDirectory).map((scenario) => ({
      name: scenario,
      command: "node",
      args: [path.join(outputDirectory, scenario)],
      options,
    })),
  );
}

async function release(context) {
  const directory = context.projectDirectory;
  await context.run("npm", ["ci", "--no-audit", "--no-fund"], infrastructure);
  await validate(context, directory);
}

function copyProject(context) {
  const copyDirectory = path.join(context.workDirectory, "project");
  rmSync(copyDirectory, { recursive: true, force: true });
  cpSync(context.projectDirectory, copyDirectory, {
    recursive: true,
    filter: (source) => !["node_modules", "dist"].includes(path.basename(source)),
  });
  return copyDirectory;
}

/** Installs the locked dependencies into a project copy, then the prepared tarball over the client. */
async function dev(context) {
  const directory = copyProject(context);
  const options = { ...infrastructure, cwd: directory };
  await context.run("npm", ["ci", "--no-audit", "--no-fund"], options);
  await context.run(
    "npm",
    ["install", "--no-audit", "--no-fund", context.clientPath],
    options,
  );
  await validate(context, directory);
}

/**
 * Validates examples/node: type-checks the TypeScript and JavaScript scenarios
 * with `tsc`, compiles them into `dist/`, and runs each one against Valkey with
 * the locked npm release of the client. Dev mode does the same in a scratch copy
 * of the project with the prepared tarball installed.
 *
 * @type {import("../lib/adapter.mjs").LanguageAdapter}
 */
export default {
  language: "node",
  release,
  dev,
};
