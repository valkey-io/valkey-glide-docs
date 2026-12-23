import { readdirSync } from "node:fs";
import path from "node:path";
import { FailureKind } from "../lib/process.mjs";

const packageName = "valkey-glide";
const infrastructure = { kind: FailureKind.infrastructure };
const scenarioEnvironment = { PYTHONDONTWRITEBYTECODE: "1" };

function scenarioFiles(projectDirectory) {
  return readdirSync(projectDirectory)
    .filter((file) => file.endsWith(".py"))
    .sort();
}

function venvPython(venvDirectory) {
  return path.join(venvDirectory, "bin", "python");
}

/** Installs the locked dependencies into a virtual environment under workDirectory. */
async function syncLockedEnvironment(context, syncArguments = []) {
  const venvDirectory = path.join(context.workDirectory, "venv");
  await context.run("uv", ["sync", "--locked", ...syncArguments], {
    ...infrastructure,
    env: { UV_PROJECT_ENVIRONMENT: venvDirectory },
  });
  return venvDirectory;
}

async function reportClientVersion(context, python) {
  const version = await context.run(
    python,
    [
      "-c",
      `import importlib.metadata as metadata; print(metadata.version("${packageName}"))`,
    ],
    { capture: true },
  );
  context.reportVersion(packageName, version);
}

/** Type-checks every example, then runs each one against Valkey. */
async function validate(context, venvDirectory) {
  const python = venvPython(venvDirectory);
  await reportClientVersion(context, python);
  await context.run(
    python,
    [
      "-m",
      "mypy",
      "--cache-dir",
      path.join(context.workDirectory, "mypy-cache"),
    ],
    { env: scenarioEnvironment },
  );
  await context.runExamples(
    scenarioFiles(context.projectDirectory).map((file) => ({
      name: file,
      command: python,
      args: [file],
      options: { env: scenarioEnvironment },
    })),
  );
}

async function release(context) {
  await validate(context, await syncLockedEnvironment(context));
}

/** Installs every locked dependency except the client, then the prepared wheel. */
async function dev(context) {
  const venvDirectory = await syncLockedEnvironment(context, [
    "--no-install-package",
    packageName,
  ]);
  await context.run(
    "uv",
    ["pip", "install", "--python", venvPython(venvDirectory), context.clientPath],
    infrastructure,
  );
  await validate(context, venvDirectory);
}

/**
 * Validates examples/python with the locked PyPI release of the client, or in
 * dev mode with a prepared wheel installed into the same locked environment.
 */
export default {
  language: "python",
  release,
  dev,
};
