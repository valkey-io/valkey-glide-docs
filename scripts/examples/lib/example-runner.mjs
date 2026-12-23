/**
 * Runs a language's examples one fresh process at a time, resetting Valkey
 * before each one and checking documented output.
 */
import { CommandError, FailureKind } from "./process.mjs";
import {
  assertExpectationsMatchExamples,
  missingFragments,
} from "./expectations.mjs";

/**
 * @typedef {object} ExampleRunner
 * @property {(command: string, args?: string[], options?: object) => Promise<string>} run
 * @property {() => Promise<void>} resetValkey Empties standalone and cluster.
 * @property {(message: string) => void} log
 * @property {Map<string, string[]>} expectations Output fragments keyed by example name.
 * @property {object[]} exampleResults Collects one result per example for the summary.
 */

/**
 * Runs every example after a Valkey reset, then fails once naming each failed example.
 * An infrastructure failure stops the loop immediately.
 *
 * @param {import("./adapter.mjs").Example[]} examples
 * @param {ExampleRunner} runner
 * @throws {CommandError} Validation failure when any example failed.
 */
export async function runExamples(examples, runner) {
  assertExpectationsMatchExamples(
    runner.expectations,
    examples.map((example) => example.name),
  );
  const results = [];
  for (const example of examples) {
    const result = await runExample(example, runner);
    results.push(result);
    runner.exampleResults.push(result);
  }
  const failedNames = results
    .filter((result) => result.status === "failed")
    .map((result) => result.name);
  if (failedNames.length === 0) {
    return;
  }
  throw new CommandError(
    `${failedNames.length} of ${examples.length} examples failed: ${failedNames.join(", ")}`,
    FailureKind.validation,
  );
}

async function runExample(example, runner) {
  await runner.resetValkey();
  runner.log(`Running example ${example.name}`);
  const expected = runner.expectations.get(example.name);
  try {
    const output = await runner.run(example.command, example.args, {
      ...example.options,
      tee: Boolean(expected),
    });
    assertOutputContains(expected, output);
    return { name: example.name, status: "passed" };
  } catch (error) {
    if (error.kind === FailureKind.infrastructure) {
      throw error;
    }
    runner.log(`Example ${example.name} failed: ${error.message}`);
    return { name: example.name, status: "failed", error: error.message };
  }
}

function assertOutputContains(expected, output) {
  const missing = missingFragments(expected ?? [], output);
  if (missing.length === 0) {
    return;
  }
  throw new CommandError(
    `output did not contain: ${missing.map((fragment) => JSON.stringify(fragment)).join(", ")}`,
    FailureKind.validation,
  );
}
