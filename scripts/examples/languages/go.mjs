import { cpSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "../lib/process.mjs";

const clientModule = "github.com/valkey-io/valkey-glide/go/v2";
const infrastructure = { kind: FailureKind.infrastructure };
const goEnvironment = { GOFLAGS: "-mod=readonly -buildvcs=false", GOWORK: "off" };

function scenarioNames(projectDirectory) {
  return readdirSync(path.join(projectDirectory, "cmd"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function checkFormatting(context, projectDirectory) {
  const unformatted = await context.run("gofmt", ["-l", "."], {
    cwd: projectDirectory,
    env: goEnvironment,
    capture: true,
  });
  if (unformatted) {
    throw new CommandError(
      `gofmt reports unformatted files:\n${unformatted}`,
      FailureKind.validation,
    );
  }
}

/** Downloads the modules that go.mod and go.sum pin; a stale go.sum fails here with instructions. */
async function downloadModules(context) {
  const options = { ...infrastructure, env: goEnvironment };
  try {
    await context.run("go", ["mod", "download"], options);
    await context.run("go", ["mod", "verify"], options);
  } catch (error) {
    throw new CommandError(
      `${error.message}. If go.sum is missing entries, regenerate it with "GOFLAGS=-mod=mod go mod tidy" in examples/go through the approved module proxy (see examples/README.md) and commit it.`,
      error.kind,
    );
  }
  const version = await context.run(
    "go",
    ["list", "-m", "-f", "{{.Version}}", clientModule],
    { ...options, capture: true },
  );
  context.reportVersion(clientModule, version);
}

/** Formats, vets, builds, and runs every scenario of a Go project whose modules are resolved. */
async function validate(context, projectDirectory) {
  const binaryDirectory = path.join(context.workDirectory, "bin");
  const options = { cwd: projectDirectory, env: goEnvironment };
  rmSync(binaryDirectory, { recursive: true, force: true });

  await checkFormatting(context, projectDirectory);
  await context.run("go", ["vet", "./..."], options);
  await context.run(
    "go",
    ["build", "-o", `${binaryDirectory}${path.sep}`, "./cmd/..."],
    options,
  );
  await context.runExamples(
    scenarioNames(projectDirectory).map((scenario) => ({
      name: scenario,
      command: path.join(binaryDirectory, scenario),
      options: { cwd: projectDirectory },
    })),
  );
}

async function release(context) {
  await downloadModules(context);
  await validate(context, context.projectDirectory);
}

/** Copies the module files and scenarios, never node-style build output, into workDirectory. */
function copyProject(context) {
  const copyDirectory = path.join(context.workDirectory, "project");
  rmSync(copyDirectory, { recursive: true, force: true });
  cpSync(context.projectDirectory, copyDirectory, { recursive: true });
  return copyDirectory;
}

async function assertClientReplaced(context, projectDirectory) {
  const replacement = await context.run(
    "go",
    ["list", "-m", "-f", "{{if .Replace}}{{.Replace.Path}}{{end}}", clientModule],
    { cwd: projectDirectory, env: goEnvironment, capture: true },
  );
  if (replacement === context.clientPath) {
    return;
  }
  throw new CommandError(
    `${clientModule} resolves to "${replacement}", not the prepared module ${context.clientPath}`,
    FailureKind.infrastructure,
  );
}

/**
 * Points a scratch copy of the project at the prepared module with a `replace`
 * directive, then lets `go mod tidy` rewrite only the copy's go.mod and go.sum.
 */
async function dev(context) {
  const projectDirectory = copyProject(context);
  const options = {
    ...infrastructure,
    cwd: projectDirectory,
    env: { GOFLAGS: "-mod=mod", GOWORK: "off" },
  };
  await context.run(
    "go",
    ["mod", "edit", `-replace=${clientModule}=${context.clientPath}`],
    options,
  );
  await context.run("go", ["mod", "tidy"], options);
  await context.run("go", ["mod", "verify"], options);
  await assertClientReplaced(context, projectDirectory);
  context.reportVersion(clientModule, `prepared module ${context.clientPath}`);
  await validate(context, projectDirectory);
}

/**
 * Validates examples/go with the pinned public Go module, or in dev mode with a
 * prepared module directory used through a `replace` in a scratch copy.
 */
export default {
  language: "go",
  release,
  dev,
};
