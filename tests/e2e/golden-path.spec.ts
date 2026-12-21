import { expect, test, type Browser, type Page } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../../src/lib/demo-accounts";

const [alice, bob] = DEMO_ACCOUNTS;

async function login(page: Page, name: string) {
  await page.goto("/login");
  await page.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Documents", exact: true })).toBeVisible();
}

async function freshLogin(browser: Browser, name: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, name);
  return { context, page };
}

test("owner edits, shares with an editor, who sees the content", async ({
  page,
  browser,
}) => {
  await login(page, alice.name);

  await page.getByRole("button", { name: "New document" }).click();
  await page.waitForURL(/\/documents\/[^/]+$/);
  const documentUrl = page.url();

  const editor = page.getByRole("textbox", { name: "Document content" });
  await expect(editor).toBeVisible();
  await editor.click();

  await page.getByRole("button", { name: "Heading 1" }).click();
  await page.keyboard.type("Quarterly Plan");
  await page.keyboard.press("Enter");
  await page.keyboard.type("Plain intro ");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.type("toolbar bold");
  await page.getByRole("button", { name: "Bold" }).click();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Heading 2" }).click();
  await page.keyboard.type("Details");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ControlOrMeta+B");
  await page.keyboard.type("shortcut bold");

  await expect(editor.locator("h1")).toHaveText("Quarterly Plan");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();

  await page.reload();
  const reloaded = page.getByRole("textbox", { name: "Document content" });
  await expect(reloaded.locator("h1")).toHaveText("Quarterly Plan");
  await expect(reloaded.locator("h2")).toHaveText("Details");
  await expect(reloaded.locator("strong").first()).toHaveText("toolbar bold");
  await expect(reloaded.locator("strong").last()).toHaveText("shortcut bold");
  await expect(reloaded).toContainText("Plain intro");

  await page.getByRole("button", { name: "Share", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Share document" });
  await dialog.getByLabel("Email").fill(bob.email);
  await dialog.getByLabel("Role").selectOption("editor");
  await dialog.getByRole("button", { name: "Share", exact: true }).click();
  await expect(dialog.getByRole("status")).toHaveText(
    `Shared with ${bob.name} as Editor.`,
  );
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL("**/login");

  const bobSession = await freshLogin(browser, bob.name);
  try {
    const bobPage = bobSession.page;
    const shared = bobPage.getByRole("region", { name: "Shared with me" });
    await shared.getByRole("link").first().click();
    await bobPage.waitForURL(documentUrl);

    const bobEditor = bobPage.getByRole("textbox", { name: "Document content" });
    await expect(bobEditor.locator("h1")).toHaveText("Quarterly Plan");
    await expect(bobEditor.locator("h2")).toHaveText("Details");
    await expect(bobEditor.locator("strong").first()).toHaveText("toolbar bold");
    await expect(bobPage.getByText("Editor", { exact: true })).toBeVisible();
    await expect(
      bobPage.getByRole("button", { name: "Share", exact: true }),
    ).toHaveCount(0);
  } finally {
    await bobSession.context.close();
  }
});

test("importing a markdown file opens a rendered document", async ({ page }) => {
  await login(page, alice.name);

  await page
    .getByLabel("Upload a .txt or .md file")
    .setInputFiles("tests/e2e/fixtures/imported-plan.md");
  await page.waitForURL(/\/documents\/[^/]+$/);

  await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue(
    "imported-plan",
  );
  const editor = page.getByRole("textbox", { name: "Document content" });
  await expect(editor.locator("h1")).toHaveText("Imported Plan");
  await expect(editor.locator("ul > li")).toHaveText(["First item", "Second item"]);
});
