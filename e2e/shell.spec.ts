import { expect, test } from '@playwright/test';

test('the shell loads on seed 42 and steps a season', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('season-readout')).toContainText('Spring 737 PCE');
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(page.getByTestId('season-readout')).toContainText('Summer 737 PCE');
});

test('the tabs stay clickable over the 3D view', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#view canvas')).toBeVisible();
  for (const name of ['Ledgers', 'The Society', 'Hand of Fate', 'The Worlds']) {
    const tab = page.getByRole('tab', { name });
    await tab.click(); // Playwright refuses when another element covers the tab.
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
});
