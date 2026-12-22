import path from "node:path";
import { inspectJavaRepository } from "../lib/client-validation.mjs";
import { CommandError, FailureKind } from "../lib/process.mjs";

const glideModule = "io.valkey:valkey-glide";
const infrastructure = { kind: FailureKind.infrastructure };

function gradleOptions(context) {
  return [
    "--console=plain",
    `--project-cache-dir=${path.join(context.workDirectory, "gradle-project-cache")}`,
    `-PexamplesBuildDirectory=${path.join(context.workDirectory, "build")}`,
  ];
}

function infrastructureError(message) {
  return new CommandError(message, FailureKind.infrastructure);
}

function parseGlideVersion(output) {
  const match = output.match(/^valkey-glide=(\S+)$/m);
  if (match) {
    return match[1];
  }
  throw infrastructureError(
    `Could not read the resolved ${glideModule} version from Gradle output`,
  );
}

async function resolveGlideVersion(context) {
  const output = await context.run(
    "./gradlew",
    [...gradleOptions(context), "--quiet", "printGlideVersion"],
    { ...infrastructure, capture: true },
  );
  return parseGlideVersion(output);
}

async function listExampleTasks(context, overrides) {
  const output = await context.run(
    "./gradlew",
    [...gradleOptions(context), ...overrides, "--quiet", "listExamples"],
    { ...infrastructure, capture: true },
  );
  const taskNames = output.split("\n").filter((line) => /^run\w+$/.test(line));
  if (taskNames.length === 0) {
    throw infrastructureError("listExamples printed no example tasks");
  }
  return taskNames;
}

/**
 * Compiles once, then runs each example task in its own Gradle invocation and JVM.
 * `overrides` are extra Gradle properties that select the client.
 */
async function validate(context, overrides) {
  const options = [...gradleOptions(context), ...overrides];
  await context.run("./gradlew", [...options, "compileJava"]);
  const taskNames = await listExampleTasks(context, overrides);
  await context.runExamples(
    taskNames.map((taskName) => ({
      name: taskName,
      command: "./gradlew",
      args: [...options, taskName],
    })),
  );
}

async function release(context) {
  context.reportVersion(glideModule, await resolveGlideVersion(context));
  await validate(context, []);
}

/** Resolves the client from the prepared Maven repository instead of Maven Central. */
async function dev(context) {
  const { version } = inspectJavaRepository(context.clientPath);
  context.reportVersion(glideModule, version);
  await validate(context, [
    `-PglideRepository=${context.clientPath}`,
    `-PglideVersion=${version}`,
  ]);
}

/**
 * Validates examples/java with Gradle against the locked Maven Central release,
 * or in dev mode against a prepared local Maven repository.
 */
export default {
  language: "java",
  release,
  dev,
};
