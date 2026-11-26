import { expect, test } from "@playwright/test";

test("the regional answer is available to screen readers after Reveal and clears on reset", async ({ page }) => {
  await page.goto("/?ea&screens=2");
  await expect(page.getByRole("button", { name: "Check my location" })).toBeDisabled();
  const answer = page.getByRole("paragraph").filter({ hasText: "USGS epicenter " });
  await expect(answer).toHaveCount(0);

  await page.getByRole("button", { name: "Reveal answer" }).press("Enter");
  await expect(answer).toContainText("35.71°, -117.50°");

  await page.getByRole("button", { name: "Reset All" }).press("Enter");
  await expect(answer).toHaveCount(0);
});
