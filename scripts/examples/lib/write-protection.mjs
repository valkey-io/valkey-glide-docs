/**
 * Detects files that a validation run created, changed, or deleted under
 * `examples/` and that git does not ignore.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind, runCommand } from "./process.mjs";

/**
 * Hashes every file under `examples/` that git does not ignore, tracked or not.
 *
 * @param {string} repositoryRoot
 * @returns {Promise<Map<string, string>>} SHA-256 digest, or "missing", per relative path.
 */
export async function snapshotExampleFiles(repositoryRoot) {
  const listing = await runCommand(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "--", "examples"],
    { cwd: repositoryRoot, capture: true, kind: FailureKind.infrastructure },
  );
  const snapshot = new Map();
  for (const relativePath of new Set(listing.split("\n").filter(Boolean))) {
    snapshot.set(
      relativePath,
      hashFile(path.join(repositoryRoot, relativePath)),
    );
  }
  return snapshot;
}

function hashFile(filePath) {
  if (!existsSync(filePath)) {
    return "missing";
  }
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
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
    `Validation created, changed, or deleted files under examples/ that git does not ignore:\n  ${changed.join("\n  ")}`,
    FailureKind.validation,
  );
}
