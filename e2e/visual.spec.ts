import { endpoint, rows } from '../tests/frankfurter';
import { expect, test } from '@playwright/test';

test('converter visual baseline', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-01T00:00:00Z'));
  await page.route(endpoint + '**', (route) =>
    route.fulfill({
      json: rows({ EUR: 0.9, RUB: 90, BTC: 0.00001, ETH: 0.00025 }),
    }),
  );
  await page.route('https://flagcdn.com/**', (route) => route.abort());
  await page.goto('/?amount=100&from=USD&to=RUB,EUR,BTC&locale=en&theme=light');
  await expect(page.getByText('9,000 RUB')).toBeVisible();
  // Keep the font family consistent across platforms.
  await page.addStyleTag({
    content: 'body, body * { font-family: Arial, sans-serif !important; }',
  });
  await expect(page).toHaveScreenshot('converter.png', {
    fullPage: true,
    animations: 'disabled',
  });
});
