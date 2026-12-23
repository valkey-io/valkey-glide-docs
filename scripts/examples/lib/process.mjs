/**
 * Child process helpers shared by the example checker and its language adapters.
 */
import { spawn } from "node:child_process";
import readline from "node:readline";

/** Failure categories. Infrastructure failures are not caused by example code. */
export const FailureKind = Object.freeze({
  validation: "validation",
  infrastructure: "infrastructure",
});

/** Raised when a command fails. `kind` is a {@link FailureKind} value. */
export class CommandError extends Error {
  constructor(message, kind) {
    super(message);
    this.name = "CommandError";
    this.kind = kind;
  }
}

/** Raised for invalid command-line input. */
export class UsageError extends Error {
  constructor(message) {
    super(message);
    this.name = "UsageError";
  }
}

/**
 * Runs a command and prefixes each output line with `prefix`.
 *
 * @param {string} command Executable name or path.
 * @param {string[]} [args] Arguments.
 * @param {object} [options]
 * @param {string} [options.cwd] Working directory.
 * @param {Record<string, string>} [options.env] Variables added to the inherited environment.
 * @param {string} [options.kind] Failure kind reported when the command fails.
 * @param {boolean} [options.capture] Return stdout instead of printing it.
 * @param {boolean} [options.tee] Return stdout and print it.
 * @param {string} [options.prefix] Text printed before each output line.
 * @returns {Promise<string>} Trimmed stdout when `capture` or `tee` is set, otherwise "".
 */
export function runCommand(command, args = [], options = {}) {
  const {
    cwd,
    env,
    kind = FailureKind.validation,
    capture = false,
    tee = false,
    prefix = "",
  } = options;
  const commandLine = [command, ...args].join(" ");

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const captured = [];

    forwardLines(child.stdout, prefix, {
      captured: capture || tee ? captured : null,
      print: !capture,
    });
    forwardLines(child.stderr, prefix, { captured: null, print: true });

    child.on("error", (error) =>
      reject(new CommandError(`${commandLine}: ${error.message}`, kind)),
    );
    child.on("close", (code) => {
      if (code === 0) {
        resolve(captured.join("\n").trim());
        return;
      }
      reject(new CommandError(`${commandLine} exited with code ${code}`, kind));
    });
  });
}

function forwardLines(stream, prefix, { captured, print }) {
  const lines = readline.createInterface({ input: stream });
  lines.on("line", (line) => {
    captured?.push(line);
    if (print) {
      process.stdout.write(`${prefix}${line}\n`);
    }
  });
}
