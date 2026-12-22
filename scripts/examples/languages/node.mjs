import { readFileSync, readdirSync, rmSync } from "node:fs";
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

async function release(context) {
  const directory = context.projectDirectory;
  const typescript = binary(directory, "tsc");
  const outputDirectory = path.join(directory, "dist");

  await context.run("npm", ["ci", "--no-audit", "--no-fund"], infrastructure);
  context.reportVersion(clientPackage, installedClientVersion(directory));
  rmSync(outputDirectory, { recursive: true, force: true });
  await context.run(typescript, ["--noEmit"]);
  await context.run(typescript, ["--outDir", outputDirectory]);
  await context.runExamples(
    scenarioFiles(outputDirectory).map((scenario) => ({
      name: scenario,
      command: "node",
      args: [path.join(outputDirectory, scenario)],
    })),
  );
}

/**
 * Validates examples/node: type-checks the TypeScript and JavaScript scenarios
 * with `tsc`, compiles them into `dist/`, and runs each one against Valkey with
 * the locked npm release of the client.
 *
 * @type {import("../lib/adapter.mjs").LanguageAdapter}
 */
export default {
  language: "node",
  release,
};
