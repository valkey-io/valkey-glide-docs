import { expect, test, type Page } from "@playwright/test";

const setLanguage = (page: Page, language: string | null) =>
  page.evaluate((key) => window.SiteLanguage.set(key as never), language);

async function expectJavaSpelling(page: Page) {
  await expect(page.getByText("requestTimeout")).toBeVisible();
  await expect(page.getByText("request_timeout")).toBeHidden();
}

async function expectPythonSpelling(page: Page) {
  await expect(page.getByText("request_timeout")).toBeVisible();
  await expect(page.getByText("requestTimeout")).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/plain");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/content");
});

test("defaults to Java spelling", async ({ page }) => {
  await expectJavaSpelling(page);
});

test("SiteLanguage.set switches spelling", async ({ page }) => {
  await setLanguage(page, "python");
  await expectPythonSpelling(page);

  await setLanguage(page, "java");
  await expectJavaSpelling(page);
});

test("set(null) returns to Java spelling", async ({ page }) => {
  await setLanguage(page, "python");
  await expectPythonSpelling(page);

  await setLanguage(page, null);
  await expectJavaSpelling(page);
});

test("a code tab click switches spelling", async ({ page }) => {
  await page.getByRole("tab", { name: "Python" }).click();
  await expectPythonSpelling(page);

  await page.getByRole("tab", { name: "Java" }).click();
  await expectJavaSpelling(page);
});

test("the picker switches spelling", async ({ page }) => {
  await page.locator("#header-picker select").selectOption({ label: "Python" });
  await expectPythonSpelling(page);

  await page.locator("#menu-picker select").selectOption({ label: "Java" });
  await expectJavaSpelling(page);
});

test("a saved language applies on the next page load", async ({ page }) => {
  await setLanguage(page, "python");
  await page.reload();

  await expectPythonSpelling(page);
});

test("names that spell the same in every language render once", async ({
  page,
}) => {
  await expect(page.locator("code", { hasText: /^timeout$/ })).toHaveCount(1);
  await expect(page.locator("code[data-client-var]")).toHaveCount(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("Java spellings show", async ({ page }) => {
    await page.goto("/content");

    await expect(page.locator("html")).not.toHaveAttribute("data-client-lang");
    await expectJavaSpelling(page);
  });
});
