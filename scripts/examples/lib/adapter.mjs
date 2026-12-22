/**
 * Contract between the orchestrator and `scripts/examples/languages/<language>.mjs`.
 *
 * Each language module default-exports a {@link LanguageAdapter}. Adapters must
 * not modify tracked files under `examples/`; the orchestrator fails the run if
 * they do. Put virtual environments, tarballs, and other scratch files in
 * `context.workDirectory`.
 *
 * @typedef {object} LanguageAdapter
 * @property {string} language Directory name under `examples/` and the `--language` value.
 * @property {(context: AdapterContext) => Promise<void>} release Validates against the
 *   public packages pinned by the project's manifest and lock file.
 */

/**
 * @typedef {object} AdapterContext
 * @property {"release"} mode
 * @property {string} projectDirectory Absolute path to `examples/<language>`.
 * @property {string} workDirectory Persistent, gitignored scratch directory for this language and mode.
 * @property {Record<string, string>} valkeyEnvironment VALKEY_HOST, VALKEY_PORT, VALKEY_CLUSTER_HOST, VALKEY_CLUSTER_PORT.
 * @property {(command: string, args?: string[], options?: RunOptions) => Promise<string>} run
 *   Runs a command with the Valkey environment and a `[language mode]` output prefix.
 * @property {(examples: Example[]) => Promise<void>} runExamples
 *   Runs each example in order, each in a fresh process, after flushing standalone and
 *   cluster Valkey. A failing example does not stop the rest; afterwards one validation
 *   error names every failed example. An infrastructure failure stops the loop immediately.
 * @property {(name: string, version: string) => void} reportVersion Records a dependency version for the summary.
 * @property {(message: string) => void} log Prints a prefixed message.
 */

/**
 * @typedef {object} Example
 * @property {string} name Label used in logs, the summary, and `expected-output.json`.
 * @property {string} command Executable that runs the example in a fresh process.
 * @property {string[]} [args]
 * @property {RunOptions} [options]
 */

/**
 * @typedef {object} RunOptions
 * @property {string} [cwd] Defaults to `projectDirectory`.
 * @property {Record<string, string>} [env] Extra environment variables.
 * @property {"validation" | "infrastructure"} [kind] Defaults to "validation". Use "infrastructure" for installs and downloads.
 * @property {boolean} [capture] Return stdout instead of printing it.
 * @property {boolean} [tee] Return stdout and print it.
 */

export {};
