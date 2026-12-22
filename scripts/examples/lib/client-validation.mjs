/**
 * Checks that a prepared client input exists and has the shape its adapter
 * expects. A bad input is an infrastructure failure: the example code was never
 * run, so the failure says nothing about the documentation.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { CommandError, FailureKind } from "./process.mjs";

const goModule = "github.com/valkey-io/valkey-glide/go/v2";
const javaArtifactDirectory = path.join("io", "valkey", "valkey-glide");
const nonPlatformClassifiers = ["sources", "javadoc"];

function listNames(directory) {
  return readdirSync(directory);
}

function fileProblem(clientPath, extensions) {
  if (!statSync(clientPath).isFile()) {
    return "is not a file";
  }
  const matches = extensions.some((extension) => clientPath.endsWith(extension));
  return matches ? undefined : `does not end in ${extensions.join(" or ")}`;
}

function csharpProblem(clientPath) {
  if (!statSync(clientPath).isDirectory()) {
    return "is not a directory";
  }
  const names = listNames(clientPath);
  if (!names.includes("Valkey.Glide.dll")) {
    return "has no Valkey.Glide.dll";
  }
  const hasNativeLibrary = names.some((name) =>
    /^(lib)?glide_rs\.(so|dylib|dll)$/.test(name),
  );
  return hasNativeLibrary ? undefined : "has no libglide_rs native library";
}

function goModuleName(clientPath) {
  const modulePath = path.join(clientPath, "go.mod");
  if (!existsSync(modulePath)) {
    return undefined;
  }
  return readFileSync(modulePath, "utf8").match(/^module\s+(\S+)/m)?.[1];
}

function hasEntries(directory, predicate = () => true) {
  return existsSync(directory) && listNames(directory).some(predicate);
}

function goProblem(clientPath) {
  if (!statSync(clientPath).isDirectory()) {
    return "is not a directory";
  }
  if (goModuleName(clientPath) !== goModule) {
    return `has no go.mod declaring module ${goModule}`;
  }
  const protobufDirectory = path.join(clientPath, "internal", "protobuf");
  if (!hasEntries(protobufDirectory, (name) => name.endsWith(".go"))) {
    return "has no generated files in internal/protobuf";
  }
  if (!hasEntries(path.join(clientPath, "rustbin"))) {
    return "has no native library under rustbin";
  }
  return undefined;
}

function isPlatformJar(fileName, version) {
  const prefix = `valkey-glide-${version}-`;
  if (!fileName.startsWith(prefix) || !fileName.endsWith(".jar")) {
    return false;
  }
  const classifier = fileName.slice(prefix.length, -".jar".length);
  return !nonPlatformClassifiers.includes(classifier);
}

/**
 * Reads the single valkey-glide version in a local Maven repository.
 *
 * @param {string} clientPath Maven repository directory.
 * @returns {{ version?: string, problem?: string }} The version, or why none was found.
 */
export function inspectJavaRepository(clientPath) {
  const moduleDirectory = path.join(clientPath, javaArtifactDirectory);
  if (!existsSync(moduleDirectory)) {
    return { problem: `has no ${javaArtifactDirectory} artifact directory` };
  }
  const versions = readdirSync(moduleDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  if (versions.length !== 1) {
    return {
      problem: `must hold exactly one valkey-glide version, found ${versions.length}`,
    };
  }
  const [version] = versions;
  const hasPlatformJar = listNames(path.join(moduleDirectory, version)).some(
    (name) => isPlatformJar(name, version),
  );
  return hasPlatformJar
    ? { version }
    : { problem: `has no platform jar for version ${version}` };
}

function javaProblem(clientPath) {
  if (!statSync(clientPath).isDirectory()) {
    return "is not a directory";
  }
  return inspectJavaRepository(clientPath).problem;
}

const inputKinds = {
  csharp: {
    expected:
      "a directory containing Valkey.Glide.dll and the matching libglide_rs native library",
    problem: csharpProblem,
  },
  go: {
    expected:
      "a prepared module directory with go.mod, internal/protobuf, and rustbin",
    problem: goProblem,
  },
  java: {
    expected:
      "a local Maven repository containing the valkey-glide Java and platform artifacts",
    problem: javaProblem,
  },
  node: {
    expected: "a packed npm .tgz",
    problem: (clientPath) => fileProblem(clientPath, [".tgz", ".tar.gz"]),
  },
  php: {
    expected: "a compiled valkey_glide.so",
    problem: (clientPath) => fileProblem(clientPath, [".so", ".dylib"]),
  },
  python: {
    expected: "a built .whl",
    problem: (clientPath) => fileProblem(clientPath, [".whl"]),
  },
  ruby: {
    expected: "a built .gem",
    problem: (clientPath) => fileProblem(clientPath, [".gem"]),
  },
};

/**
 * Fails unless the prepared client input exists and has the shape its language expects.
 *
 * @param {string} language Adapter language.
 * @param {string} clientPath Absolute path to the prepared input.
 * @throws {CommandError} An infrastructure failure naming the problem, the expected shape, and the preparation script.
 */
export function assertClientInput(language, clientPath) {
  const kind = inputKinds[language];
  if (!kind) {
    throw new CommandError(
      `No client input rules for ${language}`,
      FailureKind.infrastructure,
    );
  }
  const problem = existsSync(clientPath)
    ? kind.problem(clientPath)
    : "does not exist";
  if (!problem) {
    return;
  }
  throw new CommandError(
    `Prepared ${language} client ${clientPath} ${problem}. Expected ${kind.expected}; prepare it with scripts/examples/prepare/${language}.sh (see examples/README.md).`,
    FailureKind.infrastructure,
  );
}
