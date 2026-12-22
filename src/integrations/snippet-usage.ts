/**
 * Astro integration that resets snippet usage when a build starts and warns
 * about regions that no page selected when the build finishes.
 */
import type { AstroIntegration } from "astro";
import {
  findUnusedRegions,
  formatUnusedRegion,
  getBuildUsageRegistry,
  resetBuildUsageRegistry,
} from "../lib/snippet-usage.ts";

/** The part of the Astro integration logger the integration uses. */
export interface WarningLogger {
  warn(message: string): void;
}

/** Warns once per unused region recorded in the process-wide registry. */
export function reportUnusedRegions(logger: WarningLogger): void {
  for (const unused of findUnusedRegions(getBuildUsageRegistry()))
    logger.warn(formatUnusedRegion(unused));
}

/** Creates the integration; register it in `astro.config.mjs`. */
export function snippetUsage(): AstroIntegration {
  return {
    name: "snippet-usage",
    hooks: {
      "astro:build:start": () => resetBuildUsageRegistry(),
      "astro:build:done": ({ logger }) => reportUnusedRegions(logger),
    },
  };
}
