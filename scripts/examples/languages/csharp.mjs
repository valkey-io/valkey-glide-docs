import { readFileSync } from "node:fs";
import path from "node:path";
import { FailureKind } from "../lib/process.mjs";

const projectFile = "ValkeyGlideExamples.csproj";
const configuration = "Release";
const infrastructure = { kind: FailureKind.infrastructure };

function artifactsDirectory(context) {
  return path.join(context.workDirectory, "artifacts");
}

function exampleAssembly(context) {
  return path.join(
    artifactsDirectory(context),
    "bin/ValkeyGlideExamples",
    configuration.toLowerCase(),
    "ValkeyGlideExamples.dll",
  );
}

/** Reads the Valkey.Glide version NuGet resolved from the restore output. */
function restoredClientVersion(context) {
  const assetsFile = path.join(
    artifactsDirectory(context),
    "obj/ValkeyGlideExamples/project.assets.json",
  );
  const assets = JSON.parse(readFileSync(assetsFile, "utf8"));
  const library = Object.keys(assets.libraries).find((name) =>
    name.toLowerCase().startsWith("valkey.glide/"),
  );
  return library ? library.split("/")[1] : "unknown";
}

/**
 * Restores and builds the example project. `properties` are extra MSBuild
 * properties; the release restore also locks to the checked-in lock file.
 */
async function restoreAndBuild(context, properties = []) {
  const artifacts = ["--artifacts-path", artifactsDirectory(context)];
  const lockMode = properties.length === 0 ? ["--locked-mode"] : [];
  await context.run(
    "dotnet",
    ["restore", projectFile, ...lockMode, ...properties, ...artifacts],
    infrastructure,
  );
  await context.run("dotnet", [
    "build",
    projectFile,
    "--no-restore",
    "--configuration",
    configuration,
    "--nologo",
    ...properties,
    ...artifacts,
  ]);
}

/** Asks the built launcher for its example names, one per line. */
async function discoverExamples(context) {
  const listing = await context.run(
    "dotnet",
    [exampleAssembly(context), "--list"],
    { capture: true },
  );
  return listing
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

async function runAllExamples(context) {
  const names = await discoverExamples(context);
  await context.runExamples(
    names.map((name) => ({
      name,
      command: "dotnet",
      args: [exampleAssembly(context), name],
    })),
  );
}

async function release(context) {
  await restoreAndBuild(context);
  context.reportVersion("Valkey.Glide", restoredClientVersion(context));
  await runAllExamples(context);
}

/** References the prepared Valkey.Glide.dll and native library instead of the NuGet package. */
async function dev(context) {
  await restoreAndBuild(context, [
    `-p:GlideClientDirectory=${context.clientPath}`,
  ]);
  const version = await context.run(
    "dotnet",
    [exampleAssembly(context), "--client-version"],
    { capture: true },
  );
  context.reportVersion("Valkey.Glide", version);
  await runAllExamples(context);
}

/**
 * Validates examples/csharp with the locked NuGet release of the client, or in
 * dev mode with a prepared Valkey.Glide build output directory.
 */
export default {
  language: "csharp",
  release,
  dev,
};
