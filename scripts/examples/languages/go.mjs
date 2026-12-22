import { readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "../lib/process.mjs";

const clientModule = "github.com/valkey-io/valkey-glide/go/v2";
const infrastructure = { kind: FailureKind.infrastructure };
const goEnvironment = { GOFLAGS: "-mod=readonly", GOWORK: "off" };

function scenarioNames(context) {
  return readdirSync(path.join(context.projectDirectory, "cmd"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function checkFormatting(context) {
  const unformatted = await context.run("gofmt", ["-l", "."], {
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

async function downloadModules(context) {
  const options = { ...infrastructure, env: goEnvironment };
  await context.run("go", ["mod", "download"], options);
  await context.run("go", ["mod", "verify"], options);
  const version = await context.run(
    "go",
    ["list", "-m", "-f", "{{.Version}}", clientModule],
    { ...options, capture: true },
  );
  context.reportVersion(clientModule, version);
}

async function release(context) {
  const binaryDirectory = path.join(context.workDirectory, "bin");
  rmSync(binaryDirectory, { recursive: true, force: true });

  await downloadModules(context);
  await checkFormatting(context);
  await context.run("go", ["vet", "./..."], { env: goEnvironment });
  await context.run(
    "go",
    ["build", "-o", `${binaryDirectory}${path.sep}`, "./cmd/..."],
    { env: goEnvironment },
  );
  await context.runExamples(
    scenarioNames(context).map((scenario) => ({
      name: scenario,
      command: path.join(binaryDirectory, scenario),
    })),
  );
}

/** Validates examples/go with the pinned public Go module. */
export default {
  language: "go",
  release,
};
