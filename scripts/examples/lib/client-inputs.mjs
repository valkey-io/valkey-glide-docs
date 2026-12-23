/**
 * Parses the prepared client inputs that dev mode consumes. The checker never
 * clones a repository, picks a revision, or builds a client; it only receives
 * one prepared input per language, from `--client <language>=<path>` or the
 * `EXAMPLES_CLIENT_<LANGUAGE>` environment variable.
 */
import path from "node:path";
import { UsageError } from "./process.mjs";

/**
 * Names the environment variable that supplies a language's prepared client.
 *
 * @param {string} language Adapter language, for example "python".
 * @returns {string} For example "EXAMPLES_CLIENT_PYTHON".
 */
export function clientEnvironmentName(language) {
  return `EXAMPLES_CLIENT_${language.toUpperCase()}`;
}

/**
 * Splits one `--client` value into a language and a path.
 *
 * @param {string} entry A `<language>=<path>` value.
 * @returns {{ language: string, clientPath: string }}
 */
export function parseClientEntry(entry) {
  const separatorIndex = entry.indexOf("=");
  const language = entry.slice(0, separatorIndex);
  const clientPath = entry.slice(separatorIndex + 1);
  if (separatorIndex <= 0 || !clientPath) {
    throw new UsageError(`--client must be <language>=<path>, got "${entry}"`);
  }
  return { language, clientPath };
}

function collectFlagInputs(entries, { knownLanguages, selectedLanguages }) {
  const inputs = new Map();
  for (const entry of entries) {
    const { language, clientPath } = parseClientEntry(entry);
    if (!knownLanguages.includes(language)) {
      throw new UsageError(`--client names unknown language "${language}"`);
    }
    if (!selectedLanguages.includes(language)) {
      throw new UsageError(`--client names ${language}, which is not selected`);
    }
    if (inputs.has(language)) {
      throw new UsageError(`--client given more than once for ${language}`);
    }
    inputs.set(language, clientPath);
  }
  return inputs;
}

function addEnvironmentInputs(inputs, { env, selectedLanguages }) {
  for (const language of selectedLanguages) {
    const value = env[clientEnvironmentName(language)];
    if (!inputs.has(language) && value) {
      inputs.set(language, value);
    }
  }
}

function assertEveryLanguageHasInput(inputs, selectedLanguages) {
  const missing = selectedLanguages.filter((language) => !inputs.has(language));
  if (missing.length === 0) {
    return;
  }
  const hints = missing.map(
    (language) =>
      `${language} (--client ${language}=<path> or ${clientEnvironmentName(language)})`,
  );
  throw new UsageError(
    `--mode dev needs a prepared client for: ${hints.join(", ")}. Dev mode never falls back to the released client; see examples/README.md.`,
  );
}

/**
 * Resolves the prepared client input for every selected language.
 *
 * Flags win over environment variables. Release mode accepts no `--client`
 * flag and ignores the environment variables. Dev mode requires an input for
 * every selected language.
 *
 * @param {object} options
 * @param {string[]} [options.entries] Raw `--client` values.
 * @param {Record<string, string | undefined>} [options.env] Environment to read `EXAMPLES_CLIENT_*` from.
 * @param {"release" | "dev"} options.mode
 * @param {string[]} options.knownLanguages Languages that have an adapter.
 * @param {string[]} options.selectedLanguages Languages this run checks.
 * @param {string} [options.baseDirectory] Directory that relative paths resolve against. Defaults to the working directory.
 * @returns {Map<string, string>} Absolute input path per language; empty in release mode.
 * @throws {UsageError} On a malformed, duplicate, unknown, unselected, or missing input.
 */
export function resolveClientInputs(options) {
  const {
    entries = [],
    env = {},
    mode,
    knownLanguages,
    selectedLanguages,
    baseDirectory = process.cwd(),
  } = options;
  if (mode !== "dev") {
    if (entries.length > 0) {
      throw new UsageError("--client applies only to --mode dev");
    }
    return new Map();
  }
  const inputs = collectFlagInputs(entries, {
    knownLanguages,
    selectedLanguages,
  });
  addEnvironmentInputs(inputs, { env, selectedLanguages });
  assertEveryLanguageHasInput(inputs, selectedLanguages);
  return new Map(
    [...inputs].map(([language, clientPath]) => [
      language,
      path.resolve(baseDirectory, clientPath),
    ]),
  );
}
