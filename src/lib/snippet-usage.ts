/**
 * Build-wide record of which snippet regions pages selected. Components record
 * the files they parse and the regions they render; the build integration
 * reads the unused remainder at the end of the build. Only files parsed during
 * the build are considered. Free of Astro and Vite dependencies.
 */
import type {
  SnippetDocument,
  SnippetRegion,
  SnippetSelection,
} from "./snippet-document.ts";

/** Defined and selected regions of one parsed file. */
export interface FileUsage {
  readonly regions: readonly SnippetRegion[];
  readonly usedNames: Set<string>;
}

/** Usage by example path. */
export type UsageRegistry = Map<string, FileUsage>;

/** A region that is defined in a parsed file but never selected. */
export interface UnusedRegion {
  readonly path: string;
  readonly name: string;
  /** 1-based line of the region's start marker. */
  readonly line: number;
}

const REGISTRY_KEY = Symbol.for("valkey-glide-docs.snippet-usage");

type GlobalWithRegistry = typeof globalThis & {
  [REGISTRY_KEY]?: UsageRegistry;
};

/** Creates an empty registry. */
export function createUsageRegistry(): UsageRegistry {
  return new Map();
}

/**
 * Returns the registry shared by the whole process. It lives on `globalThis`
 * under a namespaced symbol because the Astro integration and the rendered
 * components can be loaded through different module graphs.
 */
export function getBuildUsageRegistry(): UsageRegistry {
  const holder = globalThis as GlobalWithRegistry;
  holder[REGISTRY_KEY] ??= createUsageRegistry();
  return holder[REGISTRY_KEY];
}

/** Empties the process-wide registry, discarding earlier usage. */
export function resetBuildUsageRegistry(): void {
  getBuildUsageRegistry().clear();
}

/**
 * Records the regions a document defines. Repeated calls for the same path
 * keep the first definitions and the usage already collected.
 */
export function recordDefinitions(
  registry: UsageRegistry,
  document: SnippetDocument,
): void {
  const path = document.source.path;
  if (registry.has(path)) return;
  registry.set(path, {
    regions: [...document.regions.values()],
    usedNames: new Set(),
  });
}

function isInside(inner: SnippetRegion, outer: SnippetRegion): boolean {
  return (
    outer.startMarkerLine < inner.startMarkerLine &&
    inner.endMarkerLine < outer.endMarkerLine
  );
}

function markUsed(usage: FileUsage, selected: SnippetRegion): void {
  usage.usedNames.add(selected.name);
  for (const region of usage.regions)
    if (isInside(region, selected)) usage.usedNames.add(region.name);
}

/**
 * Records a successful render. Each selected region and every region nested
 * inside it become used. A whole-file selection marks nothing.
 */
export function recordSelection(
  registry: UsageRegistry,
  document: SnippetDocument,
  selection: SnippetSelection,
): void {
  recordDefinitions(registry, document);
  if (selection.kind === "whole-file") return;
  const usage = registry.get(document.source.path);
  if (usage === undefined) return;
  for (const name of selection.names) {
    const selected = document.regions.get(name);
    if (selected !== undefined) markUsed(usage, selected);
  }
}

/** Lists unused regions, files in recording order, regions by start line. */
export function findUnusedRegions(registry: UsageRegistry): UnusedRegion[] {
  return [...registry].flatMap(([path, usage]) =>
    usage.regions
      .filter((region) => !usage.usedNames.has(region.name))
      .map((region) => ({
        path,
        name: region.name,
        line: region.startMarkerLine,
      })),
  );
}

/** Formats a warning such as `examples/python/foo.py: region "bar" (line 12) is never rendered`. */
export function formatUnusedRegion(unused: UnusedRegion): string {
  const path = unused.path.replace(/^\//, "");
  return `${path}: region "${unused.name}" (line ${unused.line}) is never rendered`;
}
