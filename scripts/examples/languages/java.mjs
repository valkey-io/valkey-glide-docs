import path from "node:path";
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

async function listExampleTasks(context) {
  const output = await context.run(
    "./gradlew",
    [...gradleOptions(context), "--quiet", "listExamples"],
    { ...infrastructure, capture: true },
  );
  const taskNames = output.split("\n").filter((line) => /^run\w+$/.test(line));
  if (taskNames.length === 0) {
    throw infrastructureError("listExamples printed no example tasks");
  }
  return taskNames;
}

/** Compiles once, then runs each example task in its own Gradle invocation and JVM. */
async function release(context) {
  const options = gradleOptions(context);
  context.reportVersion(glideModule, await resolveGlideVersion(context));
  await context.run("./gradlew", [...options, "compileJava"]);
  const taskNames = await listExampleTasks(context);
  await context.runExamples(
    taskNames.map((taskName) => ({
      name: taskName,
      command: "./gradlew",
      args: [...options, taskName],
    })),
  );
}

/** Validates examples/java with Gradle against the locked Maven Central release. */
export default {
  language: "java",
  release,
};
