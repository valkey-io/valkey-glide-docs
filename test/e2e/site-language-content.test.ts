import { expect, test, type Page } from "@playwright/test";

const setLanguage = (page: Page, language: string | null) =>
  page.evaluate((key) => window.SiteLanguage.set(key as never), language);

async function expectJavaContent(page: Page) {
  await expect(page.getByText("requestTimeout")).toBeVisible();
  await expect(page.getByText("request_timeout")).toBeHidden();
  await expect(page.getByText("Java section body")).toBeVisible();
  await expect(page.getByText("Python section body")).toBeHidden();
}

async function expectPythonContent(page: Page) {
  await expect(page.getByText("request_timeout")).toBeVisible();
  await expect(page.getByText("requestTimeout")).toBeHidden();
  await expect(page.getByText("Python section body")).toBeVisible();
  await expect(page.getByText("Java section body")).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/plain");
  await page.evaluate(() => localStorage.clear());
  await page.goto("/content");
});

test("defaults to Java spelling and Java section", async ({ page }) => {
  await expectJavaContent(page);
});

test("SiteLanguage.set switches spelling and sections", async ({ page }) => {
  await setLanguage(page, "python");
  await expectPythonContent(page);

  await setLanguage(page, "java");
  await expectJavaContent(page);
});

test("set(null) returns to Java content", async ({ page }) => {
  await setLanguage(page, "python");
  await expectPythonContent(page);

  await setLanguage(page, null);
  await expectJavaContent(page);
});

test("a code tab click switches spelling and sections", async ({ page }) => {
  await page.getByRole("tab", { name: "Python" }).click();
  await expectPythonContent(page);

  await page.getByRole("tab", { name: "Java" }).click();
  await expectJavaContent(page);
});

test("the picker switches spelling and sections", async ({ page }) => {
  await page.locator("#header-picker select").selectOption({ label: "Python" });
  await expectPythonContent(page);

  await page.locator("#menu-picker select").selectOption({ label: "Java" });
  await expectJavaContent(page);
});

test("a saved language applies on the next page load", async ({ page }) => {
  await setLanguage(page, "python");
  await page.reload();

  await expectPythonContent(page);
});

test("names that spell the same in every language render once", async ({
  page,
}) => {
  await expect(page.locator("code", { hasText: /^timeout$/ })).toHaveCount(1);
  await expect(page.locator("code[data-client-var]")).toHaveCount(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("Java content and spellings show", async ({ page }) => {
    await page.goto("/content");

    await expect(page.locator("html")).not.toHaveAttribute("data-client-lang");
    await expectJavaContent(page);
  });
});
