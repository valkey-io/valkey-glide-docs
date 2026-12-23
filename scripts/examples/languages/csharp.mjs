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

async function restoreAndBuild(context) {
  const artifacts = ["--artifacts-path", artifactsDirectory(context)];
  await context.run(
    "dotnet",
    ["restore", projectFile, "--locked-mode", ...artifacts],
    infrastructure,
  );
  await context.run("dotnet", [
    "build",
    projectFile,
    "--no-restore",
    "--configuration",
    configuration,
    "--nologo",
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

async function release(context) {
  await restoreAndBuild(context);
  context.reportVersion("Valkey.Glide", restoredClientVersion(context));
  const names = await discoverExamples(context);
  await context.runExamples(
    names.map((name) => ({
      name,
      command: "dotnet",
      args: [exampleAssembly(context), name],
    })),
  );
}

/** Validates examples/csharp with the locked NuGet release of the client. */
export default {
  language: "csharp",
  release,
};
