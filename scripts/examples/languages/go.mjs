import {
  copyFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "../lib/process.mjs";

const clientModule = "github.com/valkey-io/valkey-glide/go/v2";
const infrastructure = { kind: FailureKind.infrastructure };

function scenarioNames(context) {
  return readdirSync(path.join(context.projectDirectory, "cmd"), {
    withFileTypes: true,
  })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function checkFormatting(context, goEnvironment) {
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

/**
 * Copies go.mod and go.sum into the work directory and points Go at the copy
 * with `-modfile`, so resolving modules never edits the checked-in files.
 */
async function prepareModuleFiles(context) {
  const modfile = path.join(context.workDirectory, "go.mod");
  const sumfile = path.join(context.workDirectory, "go.sum");
  const checkedInSum = path.join(context.projectDirectory, "go.sum");
  copyFileSync(path.join(context.projectDirectory, "go.mod"), modfile);
  rmSync(sumfile, { force: true });
  if (existsSync(checkedInSum)) {
    copyFileSync(checkedInSum, sumfile);
  }
  const goEnvironment = { GOFLAGS: `-modfile=${modfile}`, GOWORK: "off" };
  await context.run("go", ["mod", "tidy"], {
    ...infrastructure,
    env: goEnvironment,
  });
  warnWhenChecksumsDiffer(context, checkedInSum, sumfile);
  return goEnvironment;
}

/** go.sum cannot be regenerated without module access, so a stale file is reported, not fatal. */
function warnWhenChecksumsDiffer(context, checkedInSum, regeneratedSum) {
  const checkedIn = existsSync(checkedInSum)
    ? readFileSync(checkedInSum, "utf8")
    : "";
  if (checkedIn !== readFileSync(regeneratedSum, "utf8")) {
    context.log(
      `WARNING: examples/go/go.sum is stale. Commit the regenerated ${regeneratedSum}.`,
    );
  }
}

async function downloadModules(context, goEnvironment) {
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

  const goEnvironment = await prepareModuleFiles(context);
  await downloadModules(context, goEnvironment);
  await checkFormatting(context, goEnvironment);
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

/**
 * Validates examples/go with the pinned public Go module. Dependencies resolve
 * through a scratch copy of go.mod and go.sum, and the Go checksum database
 * verifies every module the checked-in go.sum does not cover.
 */
export default {
  language: "go",
  release,
};
