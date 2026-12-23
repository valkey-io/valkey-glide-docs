/**
 * Loads example sources that documentation may reference. Owns the file-type
 * registry, example path rules, the symlink containment check, and lookup
 * through a lazy Vite source map.
 */
import { realpathSync } from "node:fs";
import { join, posix, sep } from "node:path";
import type {
  ExampleFileType,
  ExampleSource,
  MarkerStyle,
} from "./snippet-document.ts";

const HASH_LINE: readonly MarkerStyle[] = ["hash-line"];
const SLASH_LINE_AND_C_BLOCK: readonly MarkerStyle[] = [
  "slash-line",
  "c-block",
];

/**
 * Example file types by lowercase extension (without the dot). An extension
 * that is not listed cannot be referenced from documentation.
 */
export const EXAMPLE_FILE_TYPES = {
  py: { highlightAs: "python", markerStyles: HASH_LINE },
  rb: { highlightAs: "ruby", markerStyles: HASH_LINE },
  toml: { highlightAs: "toml", markerStyles: HASH_LINE },
  yaml: { highlightAs: "yaml", markerStyles: HASH_LINE },
  ts: { highlightAs: "ts", markerStyles: SLASH_LINE_AND_C_BLOCK },
  js: { highlightAs: "js", markerStyles: SLASH_LINE_AND_C_BLOCK },
  mjs: { highlightAs: "js", markerStyles: SLASH_LINE_AND_C_BLOCK },
  cjs: { highlightAs: "js", markerStyles: SLASH_LINE_AND_C_BLOCK },
  java: { highlightAs: "java", markerStyles: SLASH_LINE_AND_C_BLOCK },
  go: { highlightAs: "go", markerStyles: SLASH_LINE_AND_C_BLOCK },
  cs: { highlightAs: "csharp", markerStyles: SLASH_LINE_AND_C_BLOCK },
  kts: { highlightAs: "kotlin", markerStyles: SLASH_LINE_AND_C_BLOCK },
  gradle: { highlightAs: "groovy", markerStyles: SLASH_LINE_AND_C_BLOCK },
  php: {
    highlightAs: "php",
    markerStyles: ["slash-line", "hash-line", "c-block"],
  },
  xml: { highlightAs: "xml", markerStyles: ["html-block"] },
  csproj: { highlightAs: "xml", markerStyles: ["html-block"] },
  mod: { highlightAs: "txt", markerStyles: ["slash-line"] },
  json: { highlightAs: "json", markerStyles: [] },
} satisfies Record<string, ExampleFileType>;

const FILE_TYPE_BY_EXTENSION: Readonly<Record<string, ExampleFileType>> =
  EXAMPLE_FILE_TYPES;

/**
 * Build and dependency directory names never rendered. Hidden directories
 * (tool caches such as `.mypy_cache`) are excluded as well.
 */
const EXCLUDED_DIRECTORIES: ReadonlySet<string> = new Set([
  "node_modules",
  ".venv",
  "venv",
  "bin",
  "obj",
  "build",
  "target",
  "vendor",
  ".gradle",
  "dist",
]);

const EXAMPLES_PREFIX = "/examples/";

// Vite requires static glob literals. Without `eager`, each value is an import
// function, so only requested files are read.
const exampleModules = import.meta.glob<string>(
  [
    "/examples/**/*",
    "!/examples/**/{node_modules,venv,bin,obj,build,target,vendor,dist}/**",
    "!/examples/**/.*/**",
  ],
  { query: "?raw", import: "default" },
);

/**
 * Thrown when an example path is invalid, unsupported, missing, or resolves
 * outside the examples directory.
 */
export class ExampleSourceError extends Error {
  /** The requested example path. */
  readonly path: string;
  /** Why the path was rejected, without the path itself. */
  readonly reason: string;

  /**
   * @param path The requested example path.
   * @param reason Why the path was rejected.
   */
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = "ExampleSourceError";
    this.path = path;
    this.reason = reason;
  }
}

function isExcludedDirectory(name: string): boolean {
  return name.startsWith(".") || EXCLUDED_DIRECTORIES.has(name);
}

function fileExtension(path: string): string {
  return posix.extname(path).slice(1).toLowerCase();
}

function isInvalidSegment(segment: string): boolean {
  return segment === ".." || segment === "." || segment === "";
}

function examplePathProblem(path: string): string | undefined {
  if (!path.startsWith(EXAMPLES_PREFIX))
    return `path must start with ${EXAMPLES_PREFIX}`;
  if (path.includes("\\")) return "path must use forward slashes";
  const segments = path.slice(1).split("/");
  if (segments.some(isInvalidSegment))
    return "path must not contain empty, '.', or '..' segments";
  if (segments.slice(0, -1).some(isExcludedDirectory))
    return "path must not point into a hidden, build, or dependency directory";
  return undefined;
}

function exampleFileType(path: string): ExampleFileType | undefined {
  const extension = fileExtension(path);
  if (!Object.hasOwn(FILE_TYPE_BY_EXTENSION, extension)) return undefined;
  return FILE_TYPE_BY_EXTENSION[extension];
}

/**
 * Throws an `ExampleSourceError` when `path` (an `/examples/...` reference)
 * resolves, through symbolic links, to a location outside
 * `<rootDirectory>/examples`.
 */
export function assertInsideExamples(
  rootDirectory: string,
  path: string,
): void {
  const examplesRoot = realpathSync(join(rootDirectory, "examples"));
  const resolved = realpathSync(join(rootDirectory, path));
  if (resolved.startsWith(examplesRoot + sep)) return;
  throw new ExampleSourceError(
    path,
    "resolves outside examples/ through a symbolic link",
  );
}

/** Overrides for where `loadExampleSource` looks, used by tests. */
export interface ExampleSourceLocation {
  /** Lazy readers keyed by `/examples/...` path. Defaults to the Vite glob. */
  modules?: Readonly<Record<string, () => Promise<string>>>;
  /** Repository root holding `examples/`. Defaults to the working directory. */
  rootDirectory?: string;
}

/**
 * Loads the example at `path`, such as `/examples/python/basic.py`, with its
 * file type. Validates the path, its extension, its presence, and its
 * containment before reading the file. Throws `ExampleSourceError`.
 */
export async function loadExampleSource(
  path: string,
  location: ExampleSourceLocation = {},
): Promise<ExampleSource> {
  const { modules = exampleModules, rootDirectory = process.cwd() } = location;
  const pathProblem = examplePathProblem(path);
  if (pathProblem !== undefined)
    throw new ExampleSourceError(path, pathProblem);
  const fileType = exampleFileType(path);
  if (fileType === undefined)
    throw new ExampleSourceError(
      path,
      `unsupported file type ".${fileExtension(path)}"`,
    );
  const importSource = modules[path];
  if (importSource === undefined)
    throw new ExampleSourceError(path, "example file not found");
  assertInsideExamples(rootDirectory, path);
  return { path, text: await importSource(), fileType };
}
