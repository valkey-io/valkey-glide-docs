import { expect, test, type Page } from "@playwright/test";

const STORAGE_KEY = "starlight-synced-tabs__progLangInExamples";

const javaPythonGroup = (page: Page) => page.locator("#java-python");
const nodeCsharpGroup = (page: Page) => page.locator("#node-csharp");
const unrelatedGroup = (page: Page) => page.locator("#unrelated");

const activeTabLabel = (group: ReturnType<typeof javaPythonGroup>) =>
  group.locator('[role="tab"][aria-selected="true"]');

const siteLanguage = (page: Page) =>
  page.evaluate(() => window.SiteLanguage.get());

const savedLabel = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);

async function saveLabel(page: Page, label: string | null) {
  await page.goto("/plain");
  await page.evaluate(
    ([key, value]) =>
      value === null
        ? localStorage.removeItem(key)
        : localStorage.setItem(key, value),
    [STORAGE_KEY, label] as const,
  );
}

async function recordStorageMutations(page: Page) {
  await page.addInitScript((key) => {
    const mutations: string[] = [];
    (window as unknown as Record<string, unknown>).storageMutations = mutations;
    const { setItem, removeItem } = Storage.prototype;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) mutations.push(`set:${value}`);
      return setItem.call(this, name, value);
    };
    Storage.prototype.removeItem = function (name) {
      if (name === key) mutations.push("remove");
      return removeItem.call(this, name);
    };
  }, STORAGE_KEY);
}

const storageMutations = (page: Page) =>
  page.evaluate(
    () => (window as unknown as Record<string, string[]>).storageMutations,
  );

test.describe("startup", () => {
  test("missing storage value selects Java", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    expect(await siteLanguage(page)).toBe("java");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
    expect(await savedLabel(page)).toBeNull();
  });

  test("invalid storage value selects Java and is left alone", async ({
    page,
  }) => {
    await saveLabel(page, "Cobol");
    await recordStorageMutations(page);
    await page.goto("/");

    expect(await siteLanguage(page)).toBe("java");
    expect(await savedLabel(page)).toBe("Cobol");
    expect(await storageMutations(page)).toEqual([]);
  });

  test("saved label is restored", async ({ page }) => {
    await saveLabel(page, "Python");
    await page.goto("/");

    expect(await siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
    await expect(page.locator("html")).toHaveAttribute(
      "data-client-lang",
      "python",
    );
  });

  test("throwing storage still updates the page", async ({ page }) => {
    await page.addInitScript(() => {
      const fail = () => {
        throw new DOMException("denied", "SecurityError");
      };
      Storage.prototype.getItem = fail;
      Storage.prototype.setItem = fail;
      Storage.prototype.removeItem = fail;
    });
    await page.goto("/");
    expect(await siteLanguage(page)).toBe("java");

    await page.evaluate(() => window.SiteLanguage.set("python"));

    expect(await siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");

    await page.evaluate(() => window.SiteLanguage.set(null));
    expect(await siteLanguage(page)).toBe("java");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
  });
  test("throwing storage keeps the language on bfcache restore", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Storage.prototype.getItem = () => {
        throw new DOMException("denied", "SecurityError");
      };
    });
    await page.goto("/");

    const language = await page.evaluate(() => {
      window.SiteLanguage.set("python");
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
      return window.SiteLanguage.get();
    });

    expect(language).toBe("python");
  });
});

test.describe("API", () => {
  test("set(null) resets to Java and clears the saved label", async ({
    page,
  }) => {
    await saveLabel(page, "Python");
    await page.goto("/");

    await page.evaluate(() => window.SiteLanguage.set(null));

    expect(await siteLanguage(page)).toBe("java");
    expect(await savedLabel(page)).toBeNull();
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
  });

  test("repeated set of the same value notifies once", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    const notified = await page.evaluate(() => {
      const received: string[] = [];
      window.SiteLanguage.subscribe((language) => received.push(language));
      window.SiteLanguage.set("go");
      window.SiteLanguage.set("go");
      window.SiteLanguage.set("go");
      return received;
    });

    expect(notified).toEqual(["go"]);
    expect(await savedLabel(page)).toBe("Go");
  });

  test("hooks run after the attribute is written", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    const attributeSeen = await page.evaluate(() => {
      let seen = "";
      window.SiteLanguage.subscribe(() => {
        seen = document.documentElement.dataset.clientLang ?? "";
      });
      window.SiteLanguage.set("node");
      return seen;
    });

    expect(attributeSeen).toBe("node");
  });

  test("a listener calling set() does not leave others on a stale language", async ({
    page,
  }) => {
    await saveLabel(page, null);
    await page.goto("/");

    const received = await page.evaluate(() => {
      const calls: string[] = [];
      window.SiteLanguage.subscribe((language) => {
        calls.push(`first:${language}`);
        if (language === "python") window.SiteLanguage.set("go");
      });
      window.SiteLanguage.subscribe((language) =>
        calls.push(`second:${language}`),
      );
      window.SiteLanguage.set("python");
      return calls;
    });

    expect(received).toEqual(["first:python", "first:go", "second:go"]);
    expect(await siteLanguage(page)).toBe("go");
  });

  test("unsubscribe stops notifications", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    const notified = await page.evaluate(() => {
      const received: string[] = [];
      const unsubscribe = window.SiteLanguage.subscribe((language) =>
        received.push(language),
      );
      window.SiteLanguage.set("python");
      unsubscribe();
      window.SiteLanguage.set("go");
      return received;
    });

    expect(notified).toEqual(["python"]);
  });
});

test.describe("persistence", () => {
  test("choice from a tab click restores on another page", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    await javaPythonGroup(page).getByRole("tab", { name: "Python" }).click();

    expect(await siteLanguage(page)).toBe("python");
    expect(await savedLabel(page)).toBe("Python");

    await page.getByRole("link", { name: "Other page" }).click();
    await expect(page).toHaveURL(/\/other$/);

    expect(await siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
  });

  test("keyboard navigation updates the site language", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    await javaPythonGroup(page).getByRole("tab", { name: "Java" }).focus();
    await page.keyboard.press("ArrowRight");

    expect(await siteLanguage(page)).toBe("python");
    expect(await savedLabel(page)).toBe("Python");
  });

  test("another browser tab updates this one", async ({ context, page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    const otherTab = await context.newPage();
    await otherTab.goto("/other");

    await otherTab.evaluate(() => window.SiteLanguage.set("python"));

    await expect.poll(() => siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");

    await otherTab.evaluate(() => window.SiteLanguage.set(null));
    await expect.poll(() => siteLanguage(page)).toBe("java");
  });

  test("restores after back navigation", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    await page.getByRole("link", { name: "Other page" }).click();
    await javaPythonGroup(page).getByRole("tab", { name: "Python" }).click();

    await page.goBack();

    expect(await siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
  });
});

test.describe("tab groups", () => {
  test("an unrelated tab group is unaffected", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    await page.evaluate(() => window.SiteLanguage.set("python"));
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
    await expect(activeTabLabel(unrelatedGroup(page))).toHaveText("Java");
    await expect(activeTabLabel(page.locator("#other-sync"))).toHaveText(
      "Java",
    );

    await unrelatedGroup(page).getByRole("tab", { name: "Python" }).click();
    await unrelatedGroup(page).getByRole("tab", { name: "Java" }).click();
    expect(await siteLanguage(page)).toBe("python");
    expect(await savedLabel(page)).toBe("Python");
  });

  test("a group missing the language keeps its panel", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    await page.evaluate(() => window.SiteLanguage.set("python"));
    await expect(activeTabLabel(nodeCsharpGroup(page))).toHaveText("Node");

    await page.evaluate(() => window.SiteLanguage.set("csharp"));
    await expect(activeTabLabel(nodeCsharpGroup(page))).toHaveText("C#");
    await page.evaluate(() => window.SiteLanguage.set("python"));
    await expect(activeTabLabel(nodeCsharpGroup(page))).toHaveText("C#");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
  });

  test("aliased ?lang= selects a tab case-insensitively", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/?lang=CSharp");

    expect(await siteLanguage(page)).toBe("csharp");
    await expect(activeTabLabel(nodeCsharpGroup(page))).toHaveText("C#");
    await expect(
      nodeCsharpGroup(page).getByRole("tabpanel", { name: "C#" }),
    ).toBeVisible();
    expect(await savedLabel(page)).toBe("C#");
  });
});

test.describe("URL precedence with Python saved", () => {
  test.beforeEach(async ({ page }) => {
    await saveLabel(page, "Python");
  });

  test("?lang=java selects and saves Java", async ({ page }) => {
    await page.goto("/?lang=java");

    expect(await siteLanguage(page)).toBe("java");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
    expect(await savedLabel(page)).toBe("Java");

    await page.goto("/other");
    expect(await siteLanguage(page)).toBe("java");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
  });

  test("?lang=go saves Go even without a Go tab", async ({ page }) => {
    await page.goto("/?lang=go");

    expect(await siteLanguage(page)).toBe("go");
    expect(await savedLabel(page)).toBe("Go");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");

    await javaPythonGroup(page).getByRole("tab", { name: "Java" }).click();

    expect(await siteLanguage(page)).toBe("java");
    expect(await savedLabel(page)).toBe("Java");
  });

  test("?lang=unknown leaves the saved choice and storage alone", async ({
    page,
  }) => {
    await recordStorageMutations(page);
    await page.goto("/?lang=unknown");

    expect(await siteLanguage(page)).toBe("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
    expect(await savedLabel(page)).toBe("Python");
    expect(await storageMutations(page)).toEqual([]);
  });
});

test.describe("language picker", () => {
  const headerPicker = (page: Page) => page.locator("#header-picker select");
  const menuPicker = (page: Page) => page.locator("#menu-picker select");

  test("lists the catalog languages and no empty option", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    const options = await headerPicker(page)
      .locator("option")
      .evaluateAll((nodes) =>
        nodes.map((node) => [
          (node as HTMLOptionElement).value,
          node.textContent?.trim(),
        ]),
      );

    expect(options.map(([value]) => value)).toEqual([
      "java",
      "python",
      "node",
      "go",
      "php",
      "csharp",
      "ruby",
    ]);
    expect(options.map(([, label]) => label)).toContain("C#");
    await expect(headerPicker(page)).toBeEnabled();
    await expect(page.getByLabel("Client language").first()).toBeAttached();
  });

  test("shows the saved language before the picker script loads", async ({
    page,
  }) => {
    await saveLabel(page, "Go");
    await page.route(/LanguagePicker\.astro.*type=script/, (route) =>
      route.abort(),
    );
    await page.goto("/");

    await expect(headerPicker(page)).toHaveValue("go");
    await expect(menuPicker(page)).toHaveValue("go");
    await expect(headerPicker(page)).toBeDisabled();
  });

  test("a code tab change updates both pickers", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    await expect(headerPicker(page)).toHaveValue("java");
    await expect(menuPicker(page)).toHaveValue("java");

    await javaPythonGroup(page).getByRole("tab", { name: "Python" }).click();

    await expect(headerPicker(page)).toHaveValue("python");
    await expect(menuPicker(page)).toHaveValue("python");
  });

  test("each picker updates panels and the other picker", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");

    await headerPicker(page).selectOption("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");
    await expect(menuPicker(page)).toHaveValue("python");

    await menuPicker(page).selectOption("csharp");
    await expect(activeTabLabel(nodeCsharpGroup(page))).toHaveText("C#");
    await expect(headerPicker(page)).toHaveValue("csharp");
    expect(await siteLanguage(page)).toBe("csharp");
    expect(await savedLabel(page)).toBe("C#");

    await headerPicker(page).selectOption("java");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Java");
    await expect(menuPicker(page)).toHaveValue("java");
  });

  test("a picker change keeps focus and scroll position", async ({ page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    await page.evaluate(() => window.scrollTo(0, 150));
    await headerPicker(page).focus();
    const scrollBefore = await page.evaluate(() => window.scrollY);

    await headerPicker(page).selectOption("python");
    await expect(activeTabLabel(javaPythonGroup(page))).toHaveText("Python");

    await expect(headerPicker(page)).toBeFocused();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
  });

  test("initializes from a saved language", async ({ page }) => {
    await saveLabel(page, "Go");
    await page.goto("/");

    await expect(headerPicker(page)).toHaveValue("go");
    await expect(menuPicker(page)).toHaveValue("go");
  });

  test("initializes from ?lang=", async ({ page }) => {
    await saveLabel(page, "Python");
    await page.goto("/?lang=ruby");

    await expect(headerPicker(page)).toHaveValue("ruby");
    await expect(menuPicker(page)).toHaveValue("ruby");
  });

  test("another browser tab updates the pickers", async ({ context, page }) => {
    await saveLabel(page, null);
    await page.goto("/");
    const otherTab = await context.newPage();
    await otherTab.goto("/other");

    await otherTab.evaluate(() => window.SiteLanguage.set("php"));

    await expect(headerPicker(page)).toHaveValue("php");
    await expect(menuPicker(page)).toHaveValue("php");
    await otherTab.evaluate(() => window.SiteLanguage.set(null));
  });
});
