/// <reference types="vitest/config" />

import { getViteConfig } from "astro/config";

export default getViteConfig({
  test: {
    include: [
      "test/components/**/*.test.ts",
      "test/lib/**/*.test.ts",
      "test/scripts/**/*.test.ts",
    ],
  },
});
