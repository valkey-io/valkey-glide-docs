#!/usr/bin/env node
/**
 * Validates the example projects under examples/ against a GLIDE client.
 *
 *   node scripts/examples/check.mjs [--mode release] [--language python]...
 *   node scripts/examples/check.mjs --mode dev --client python=<wheel> [--client <language>=<path>]...
 *
 * Release mode uses the public packages that each project pins. Dev mode uses
 * one prepared client input per language, from `--client <language>=<path>` or
 * `EXAMPLES_CLIENT_<LANGUAGE>`. The checker never clones, builds, or picks a
 * client revision; see scripts/examples/prepare/ and examples/README.md.
 *
 * Run it inside the examples-runner container. The checker does not start or
 * stop Docker; it waits for the runner's disposable Valkey endpoints and
 * flushes both before every example.
 *
 * Exit codes: 0 passed, 1 validation failure, 2 infrastructure failure, 64 usage error.
 */
import { mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { assertClientInput } from "./lib/client-validation.mjs";
import { resolveClientInputs } from "./lib/client-inputs.mjs";
import { runExamples } from "./lib/example-runner.mjs";
import { loadExpectations } from "./lib/expectations.mjs";
import {
  CommandError,
  FailureKind,
  UsageError,
  runCommand,
} from "./lib/process.mjs";
import {
  createFlush,
  endpointEnvironment,
  isDisposable,
  readEndpoints,
  waitForEndpoints,
} from "./lib/valkey.mjs";
import {
  assertExamplesUnchanged,
  snapshotExampleFiles,
} from "./lib/write-protection.mjs";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const examplesRoot = path.join(repositoryRoot, "examples");
const languagesRoot = path.join(repositoryRoot, "scripts/examples/languages");
const cacheRoot = path.join(repositoryRoot, ".cache/examples");
const exitCodes = { usage: 64, validation: 1, infrastructure: 2 };

function availableLanguages() {
  return readdirSync(languagesRoot)
    .filter((file) => file.endsWith(".mjs"))
    .map((file) => path.basename(file, ".mjs"))
    .sort();
}

function parseCommandLine() {
  const { values } = parseArgs({
    options: {
      mode: { type: "string", default: "release" },
      language: { type: "string", multiple: true },
      client: { type: "string", multiple: true },
    },
  });
  if (values.mode !== "release" && values.mode !== "dev") {
    throw new UsageError("--mode must be release or dev");
  }
  const knownLanguages = availableLanguages();
  const languages = values.language ?? knownLanguages;
  return {
    mode: values.mode,
    languages,
    clientInputs: resolveClientInputs({
      entries: values.client,
      env: process.env,
      mode: values.mode,
      knownLanguages,
      selectedLanguages: languages,
    }),
  };
}

async function loadAdapter(language) {
  if (!availableLanguages().includes(language)) {
    throw new UsageError(`No adapter for language "${language}"`);
  }
  const moduleUrl = pathToFileURL(path.join(languagesRoot, `${language}.mjs`));
  const { default: adapter } = await import(moduleUrl.href);
  return adapter;
}

function createContext(adapter, environment) {
  const {
    mode,
    clientPath,
    flush,
    valkeyEnvironment,
    versions,
    exampleResults,
  } = environment;
  const prefix = `[${adapter.language} ${mode}] `;
  const projectDirectory = path.join(examplesRoot, adapter.language);
  const workDirectory = path.join(cacheRoot, "work", adapter.language, mode);
  mkdirSync(workDirectory, { recursive: true });
  const log = (message) => console.log(`${prefix}${message}`);
  const run = (command, args = [], runOptions = {}) =>
    runCommand(command, args, {
      cwd: projectDirectory,
      ...runOptions,
      env: { ...valkeyEnvironment, ...runOptions.env },
      prefix,
    });
  const runner = {
    run,
    resetValkey: flush,
    log,
    expectations: loadExpectations(projectDirectory),
    exampleResults,
  };

  return {
    mode,
    clientPath,
    projectDirectory,
    workDirectory,
    valkeyEnvironment,
    run,
    runExamples: (examples) => runExamples(examples, runner),
    reportVersion: (name, version) => versions.push(`${name} ${version}`),
    log,
  };
}

async function runLanguage(adapter, options, valkey) {
  const versions = [];
  const exampleResults = [];
  const result = {
    language: adapter.language,
    mode: options.mode,
    versions,
    examples: exampleResults,
    status: "passed",
  };

  try {
    const clientPath = options.clientInputs.get(adapter.language);
    if (options.mode === "dev") {
      assertClientInput(adapter.language, clientPath);
    }
    const snapshotBefore = await snapshotExampleFiles(repositoryRoot);
    const context = createContext(adapter, {
      mode: options.mode,
      clientPath,
      flush: valkey.flush,
      valkeyEnvironment: valkey.environment,
      versions,
      exampleResults,
    });
    await adapter[options.mode](context);
    await assertExamplesUnchanged(repositoryRoot, snapshotBefore);
  } catch (error) {
    result.status = error.kind ?? FailureKind.validation;
    result.error = error.message;
    console.error(
      `[${adapter.language} ${options.mode}] ${result.status} failure: ${error.message}`,
    );
  }
  return result;
}

function printSummary(results) {
  console.log("\nSummary");
  for (const result of results) {
    const versions = result.versions.join(", ") || "no versions reported";
    console.log(
      `  ${result.language} ${result.mode}: ${result.status} (${versions})`,
    );
    printFailedExamples(result);
  }
}

function printFailedExamples(result) {
  const failed = result.examples.filter(
    (example) => example.status === "failed",
  );
  for (const example of failed) {
    console.log(`    failed example: ${example.name}`);
  }
}

function exitCodeFor(results) {
  const statuses = new Set(results.map((result) => result.status));
  if (statuses.has(FailureKind.validation)) {
    return exitCodes.validation;
  }
  return statuses.has(FailureKind.infrastructure)
    ? exitCodes.infrastructure
    : 0;
}

async function connectToValkey() {
  const endpoints = readEndpoints();
  const disposable = isDisposable();
  if (!disposable) {
    throw new CommandError(
      "Valkey endpoints are not marked disposable (EXAMPLES_VALKEY_DISPOSABLE=1). Run the checker inside examples-runner: docker compose -f examples/compose.yaml exec -T examples-runner node scripts/examples/check.mjs",
      FailureKind.infrastructure,
    );
  }
  await waitForEndpoints(endpoints);
  return {
    flush: createFlush(endpoints, { disposable }),
    environment: endpointEnvironment(endpoints),
  };
}

async function main() {
  const options = parseCommandLine();
  const adapters = await Promise.all(options.languages.map(loadAdapter));
  const valkey = await connectToValkey();
  const results = [];

  for (const adapter of adapters) {
    results.push(await runLanguage(adapter, options, valkey));
  }

  printSummary(results);
  return exitCodeFor(results);
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(error.message);
  if (error instanceof UsageError) {
    process.exitCode = exitCodes.usage;
  } else {
    process.exitCode = exitCodes[error.kind] ?? exitCodes.validation;
  }
}
