import { expect, test } from "vitest";
import {
  buildSiteLanguageContentCss,
  siteLanguageContentCss,
} from "../../src/components/site-language-content-css";
import { CLIENT_LANGUAGES } from "../../src/components/client-languages";

test("emits show and hide rules for every catalog language", () => {
  for (const language of CLIENT_LANGUAGES) {
    expect(siteLanguageContentCss).toContain(
      `html[data-client-lang="${language}"] [data-client-section]:not([data-client-section="${language}"]) { display: none; }`,
    );
    expect(siteLanguageContentCss).toContain(
      `html[data-client-lang="${language}"] [data-client-var] > [data-languages~="${language}"] { display: inline; }`,
    );
  }
});

test("treats an absent attribute as Java", () => {
  expect(siteLanguageContentCss).toContain(
    `html:not([data-client-lang]) [data-client-section]:not([data-client-section="java"]) { display: none; }`,
  );
  expect(siteLanguageContentCss).toContain(
    `html:not([data-client-lang]) [data-client-var] > [data-languages~="java"] { display: inline; }`,
  );
});

test("hides every Var spelling by default", () => {
  expect(siteLanguageContentCss).toContain(
    "[data-client-var] > span { display: none; }",
  );
});

test("honors a custom default language and attribute", () => {
  const css = buildSiteLanguageContentCss(
    ["java", "python"],
    "python",
    "data-x",
  );

  expect(css).toContain(
    `html:not([data-x]) [data-client-section]:not([data-client-section="python"])`,
  );
  expect(css).not.toContain("data-client-lang");
});
