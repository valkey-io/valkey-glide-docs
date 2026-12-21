import { expect, test } from "vitest";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import Section from "../../src/components/Section.astro";
import {
  assertClientLanguage,
  assertNoHeadings,
} from "../../src/components/section-validation";
import { CLIENT_LANGUAGES } from "../../src/components/client-languages";

test("accepts every catalog language", () => {
  for (const language of CLIENT_LANGUAGES) {
    expect(() => assertClientLanguage(language)).not.toThrow();
  }
});

test("rejects an unknown language key", () => {
  for (const language of ["rust", "Python", "", undefined, "toString"]) {
    expect(() => assertClientLanguage(language)).toThrow(
      /requires a valid client language/,
    );
  }
});

test("rejects headings inside section content", () => {
  expect(() => assertNoHeadings("<h2>Title</h2>")).toThrow(/headings/);
  expect(() => assertNoHeadings("<p>text</p>")).not.toThrow();
  expect(() => assertNoHeadings('<h3 id="setup">Setup</h3>')).toThrow(
    /headings/,
  );
});

test("allows heading markup shown in a code block", () => {
  const codeBlock =
    '<pre><code>&lt;h2&gt;Title&lt;/h2&gt;</code></pre><button data-code="<h2>Title</h2>">Copy</button>';
  expect(() => assertNoHeadings(codeBlock)).not.toThrow();
});

test("Section renders its language marker and label", async () => {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Section, {
    props: { lang: "python" },
    slots: { default: "<p>body</p>" },
  });

  expect(html).toContain('data-client-section="python"');
  expect(html).toContain("Python");
  expect(html).toContain("<p>body</p>");
});

test("Section fails to render for an unknown language", async () => {
  const container = await AstroContainer.create();

  await expect(
    container.renderToString(Section, {
      props: { lang: "rust" as never },
      slots: { default: "body" },
    }),
  ).rejects.toThrow(/requires a valid client language/);
});
