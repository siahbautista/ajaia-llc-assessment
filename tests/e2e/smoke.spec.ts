import { expect, test } from "@playwright/test";
import { DEMO_ACCOUNTS } from "../../src/lib/demo-accounts";

test("login page lists the demo accounts", async ({ page }) => {
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Sign in to DocShare" }),
  ).toBeVisible();
  for (const { name } of DEMO_ACCOUNTS) {
    await expect(page.getByText(name).first()).toBeVisible();
  }
});
