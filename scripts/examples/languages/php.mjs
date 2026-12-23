import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";
import { CommandError, FailureKind } from "../lib/process.mjs";

const infrastructure = { kind: FailureKind.infrastructure };
const requiredClasses = [
  "ValkeyGlide",
  "ValkeyGlideCluster",
  "ValkeyGlideException",
];
const extensionFile = path.join("modules", "valkey_glide.so");

function readReleasePin(projectDirectory) {
  return JSON.parse(
    readFileSync(path.join(projectDirectory, "glide-release.json"), "utf8"),
  );
}

function phpFiles(projectDirectory) {
  return readdirSync(projectDirectory)
    .filter((file) => file.endsWith(".php"))
    .sort();
}

function scenarioFiles(projectDirectory) {
  return phpFiles(projectDirectory).filter((file) => file !== "support.php");
}

async function phpMinorVersion(context) {
  return context.run(
    "php",
    ["-r", "echo PHP_MAJOR_VERSION, '.', PHP_MINOR_VERSION;"],
    { ...infrastructure, capture: true },
  );
}

async function assertSupportedPhp(context, supportedVersions) {
  const version = await phpMinorVersion(context);
  if (supportedVersions.includes(version)) {
    return version;
  }
  throw new CommandError(
    `PHP ${version} is not supported by this valkey_glide release (supported: ${supportedVersions.join(", ")}). ` +
      "Put a supported php, phpize, and php-config first on PATH.",
    FailureKind.infrastructure,
  );
}

function sha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

async function downloadArchive(context, pin, archivePath) {
  await context.run(
    "curl",
    [
      "--fail",
      "--silent",
      "--show-error",
      "--location",
      "--output",
      archivePath,
      pin.archive,
    ],
    infrastructure,
  );
  const digest = sha256(archivePath);
  if (digest === pin.sha256) {
    return;
  }
  throw new CommandError(
    `Checksum mismatch for ${pin.archive}: expected ${pin.sha256}, got ${digest}`,
    FailureKind.infrastructure,
  );
}

/** Runs the phpize/configure/make build that PECL and PIE perform, without `make install`. */
async function buildExtension(context, buildDirectory) {
  const build = { ...infrastructure, cwd: buildDirectory };
  const jobs = `-j${availableParallelism()}`;
  await context.run("phpize", [], build);
  await context.run(
    "./configure",
    ["--enable-valkey-glide", "--with-php-config=php-config"],
    build,
  );
  await context.run("make", [jobs, "build-modules-pre"], build);
  await context.run("make", [jobs], build);
  return path.join(buildDirectory, extensionFile);
}

/** Builds the pinned PECL release archive from GitHub releases. */
async function buildReleaseExtension(context, pin, phpVersion) {
  const buildRoot = path.join(
    context.workDirectory,
    `valkey_glide-${pin.version}-php${phpVersion}`,
  );
  const extensionPath = path.join(
    buildRoot,
    `valkey_glide-${pin.version}`,
    extensionFile,
  );
  if (existsSync(extensionPath)) {
    context.log(`Reusing ${extensionPath}`);
    return extensionPath;
  }

  rmSync(buildRoot, { recursive: true, force: true });
  mkdirSync(buildRoot, { recursive: true });
  const archivePath = path.join(
    buildRoot,
    path.basename(new URL(pin.archive).pathname),
  );
  await downloadArchive(context, pin, archivePath);
  await context.run(
    "tar",
    ["-xzf", archivePath, "-C", buildRoot],
    infrastructure,
  );
  return buildExtension(
    context,
    path.join(buildRoot, `valkey_glide-${pin.version}`),
  );
}

function phpArguments(extensionPath, ...args) {
  return ["-n", "-d", `extension=${extensionPath}`, ...args];
}

async function lint(context) {
  for (const file of phpFiles(context.projectDirectory)) {
    await context.run("php", ["-n", "-l", file]);
  }
}

async function loadedExtensionVersion(context, extensionPath) {
  const classList = requiredClasses.map((name) => `'${name}'`).join(", ");
  const script =
    `foreach ([${classList}] as $name) { if (!class_exists($name)) { fwrite(STDERR, "Missing class $name\\n"); exit(1); } } ` +
    "echo phpversion('valkey_glide');";
  return context.run("php", phpArguments(extensionPath, "-r", script), {
    capture: true,
  });
}

/** Lints, loads the extension, and runs every example against it. */
async function validate(context, extensionPath) {
  await lint(context);
  const version = await loadedExtensionVersion(context, extensionPath);
  context.reportVersion("valkey_glide", version);
  context.reportVersion("php", await phpMinorVersion(context));
  await context.runExamples(
    scenarioFiles(context.projectDirectory).map((file) => ({
      name: file,
      command: "php",
      args: phpArguments(extensionPath, file),
    })),
  );
}

async function release(context) {
  const pin = readReleasePin(context.projectDirectory);
  const phpVersion = await assertSupportedPhp(context, pin.php);
  await validate(
    context,
    await buildReleaseExtension(context, pin, phpVersion),
  );
}

/** Loads the prepared valkey_glide.so in place of the pinned release build. */
async function dev(context) {
  await validate(context, context.clientPath);
}

/**
 * PHP adapter: loads valkey_glide with `php -d extension=` and runs every
 * example. Release mode builds the pinned archive; dev mode loads the prepared
 * extension.
 */
export default {
  language: "php",
  release,
  dev,
};
