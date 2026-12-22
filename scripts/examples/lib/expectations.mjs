/**
 * Output expectations for examples whose documented code reports failures by
 * printing instead of throwing.
 *
 * Each language project may contain `expected-output.json`, an object that maps
 * an example name to a string, or to an array of strings, that its standard
 * output must contain.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "./process.mjs";

const expectationsFile = "expected-output.json";

/**
 * Loads the expectations of a language project.
 *
 * @param {string} projectDirectory Absolute path to `examples/<language>`.
 * @returns {Map<string, string[]>} Expected output fragments keyed by example name.
 */
export function loadExpectations(projectDirectory) {
  const filePath = path.join(projectDirectory, expectationsFile);
  if (!existsSync(filePath)) {
    return new Map();
  }
  const parsed = JSON.parse(readFileSync(filePath, "utf8"));
  return new Map(
    Object.entries(parsed).map(([name, expected]) => [name, [expected].flat()]),
  );
}

/**
 * Returns the expected fragments that `output` does not contain.
 *
 * @param {string[]} expectedFragments
 * @param {string} output
 * @returns {string[]}
 */
export function missingFragments(expectedFragments, output) {
  return expectedFragments.filter((fragment) => !output.includes(fragment));
}

/**
 * Fails when an expectation names an example that does not exist, which would
 * otherwise skip its check silently.
 *
 * @param {Map<string, string[]>} expectations
 * @param {string[]} exampleNames
 * @throws {CommandError} Validation failure naming each unknown example.
 */
export function assertExpectationsMatchExamples(expectations, exampleNames) {
  const known = new Set(exampleNames);
  const unknown = [...expectations.keys()].filter((name) => !known.has(name));
  if (unknown.length === 0) {
    return;
  }
  throw new CommandError(
    `${expectationsFile} names unknown examples: ${unknown.join(", ")}`,
    FailureKind.validation,
  );
}
