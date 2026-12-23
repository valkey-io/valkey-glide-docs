/**
 * Detects files that a validation run created, changed, or deleted under
 * `examples/`, outside the build and dependency output that the repository's
 * gitignore rules already exclude. It reads the filesystem only, so it works
 * in a linked git worktree where `.git` is not mounted.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "./process.mjs";

/** Directory names that hold build or dependency output. */
export const ignoredDirectoryNames = new Set([
  ".bundle",
  ".gradle",
  ".mypy_cache",
  ".venv",
  "__pycache__",
  "artifacts",
  "bin",
  "build",
  "dist",
  "node_modules",
  "obj",
  "vendor",
]);

/** Generated file names and extensions that the example projects gitignore. */
export const ignoredFileNames = new Set(["go.work", "go.work.sum"]);
export const ignoredFileExtensions = new Set([".pyc", ".so"]);

function isIgnoredFile(name) {
  return (
    ignoredFileNames.has(name) || ignoredFileExtensions.has(path.extname(name))
  );
}

/**
 * Lists every checked file under `directory`, pruning ignored directories.
 *
 * @param {string} directory Absolute directory to walk.
 * @returns {string[]} Absolute file paths.
 */
export function listCheckedFiles(directory) {
  const files = [];
  const pending = [directory];
  while (pending.length > 0) {
    const current = pending.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const entryPath = path.join(current, entry.name);
      if (entry.isDirectory() && !ignoredDirectoryNames.has(entry.name)) {
        pending.push(entryPath);
      } else if (entry.isFile() && !isIgnoredFile(entry.name)) {
        files.push(entryPath);
      }
    }
  }
  return files;
}

/**
 * Hashes every checked file under `examples/`.
 *
 * @param {string} repositoryRoot
 * @returns {Promise<Map<string, string>>} SHA-256 digest per relative path.
 */
export async function snapshotExampleFiles(repositoryRoot) {
  const snapshot = new Map();
  for (const filePath of listCheckedFiles(path.join(repositoryRoot, "examples"))) {
    const digest = createHash("sha256").update(readFileSync(filePath));
    snapshot.set(path.relative(repositoryRoot, filePath), digest.digest("hex"));
  }
  return snapshot;
}

/**
 * Lists the paths whose digest differs between two snapshots.
 *
 * @param {Map<string, string>} before
 * @param {Map<string, string>} after
 * @returns {string[]}
 */
export function changedPaths(before, after) {
  const paths = new Set([...before.keys(), ...after.keys()]);
  return [...paths].filter(
    (relativePath) => before.get(relativePath) !== after.get(relativePath),
  );
}

/**
 * Fails when the examples tree differs from `snapshotBefore`.
 *
 * @param {string} repositoryRoot
 * @param {Map<string, string>} snapshotBefore
 * @throws {CommandError} Validation failure listing the changed paths.
 */
export async function assertExamplesUnchanged(repositoryRoot, snapshotBefore) {
  const changed = changedPaths(
    snapshotBefore,
    await snapshotExampleFiles(repositoryRoot),
  );
  if (changed.length === 0) {
    return;
  }
  throw new CommandError(
    `Validation created, changed, or deleted files under examples/ outside ignored build output:\n  ${changed.join("\n  ")}`,
    FailureKind.validation,
  );
}
