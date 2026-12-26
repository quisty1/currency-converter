import { endpoint, rows } from '../tests/frankfurter';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route(endpoint + '**', (route) =>
    route.fulfill({
      json: rows({
        EUR: 0.9,
        RUB: 90,
        VND: 25932.753,
        BTC: 0.00001,
        ETH: 0.00025,
      }),
    }),
  );
  await page.goto('/?amount=100&from=USD&to=RUB,EUR,BTC&locale=ru');
});

test('converts, updates URL and opens currency manager', async ({ page }) => {
  await expect(page.getByText('9 000 RUB')).toBeVisible();
  await page.getByLabel('Сумма').fill('200');
  await expect(page).toHaveURL(/amount=200/);
  await expect(page.getByText('18 000 RUB')).toBeVisible();
  await page.getByRole('button', { name: 'Изменить', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByPlaceholder('Название или код валюты').fill('EUR');
  await page
    .getByRole('dialog')
    .getByRole('checkbox', { name: 'Убрать EUR' })
    .click();
  await page.getByRole('button', { name: 'Готово' }).click();
  await expect(page.getByText('EUR', { exact: true })).not.toBeVisible();
});

test('keeps an intentionally empty list after reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Изменить', exact: true }).click();
  const checked = page.getByRole('checkbox', { checked: true });
  while (await checked.count()) await checked.first().click();
  await page.getByRole('button', { name: 'Готово' }).click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Выбрать валюты' }),
  ).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(0);
});

test('uses the chosen result as base and keeps the amount and order', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Считать из EUR' }).click();
  await expect(page).toHaveURL(
    /amount=100&from=EUR&to=RUB%2CUSD%2Ccrypto%3Abitcoin/,
  );
  await expect(page.getByText('111,11 USD')).toBeVisible();
});

test('keeps the monetary value when switching languages and typing a fraction', async ({
  page,
}) => {
  await page.getByLabel('Сумма').fill('1,000');
  await page.getByRole('combobox', { name: 'Язык' }).click();
  await page.getByRole('option', { name: 'EN' }).click();
  await expect(page.getByText('90 RUB', { exact: true })).toBeVisible();
  await page.getByLabel('Amount').fill('12.');
  await expect(page.getByText('1,080 RUB', { exact: true })).toBeVisible();
});

test('searches across both categories and starts a new search on reopen', async ({
  page,
}) => {
  const edit = page.getByRole('button', { name: 'Изменить', exact: true });
  await edit.click();
  const search = page.getByPlaceholder('Название или код валюты');
  await search.fill('eth');
  await expect(
    page.getByRole('checkbox', { name: 'Добавить ETH' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Готово' }).click();
  await edit.click();
  await expect(search).toHaveValue('');
});
test('fits long results on an iPhone-sized viewport', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(
    '/?amount=1000000&from=USD&to=RUB,EUR,BTC,ETH,VND&locale=en&theme=dark',
  );

  await expect(page.getByText('25,932,753,000 VND')).toBeVisible();
  const eth = page.getByText('250 ETH', { exact: true });
  await expect(eth).toBeVisible();
  const box = await eth.boundingBox();
  expect(box.y + box.height).toBeLessThan(852);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});

test('has no horizontal overflow at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/?amount=1000000&from=USD&to=RUB,EUR,BTC&locale=ru');
  await expect(page.getByText('90 000 000 RUB')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test('supports keyboard reordering without duplicates', async ({ page }) => {
  await page.getByRole('button', { name: 'Изменить', exact: true }).click();
  const handle = page.getByRole('button', { name: 'Изменить порядок RUB' });
  await handle.focus();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(page).toHaveURL(/to=EUR%2CRUB%2Ccrypto%3Abitcoin/);
});

test('reorders results on the main screen and restores the saved order', async ({
  page,
  isMobile,
}) => {
  await page.getByText('9 000 RUB', { exact: true }).waitFor();
  const handle = (symbol: string) =>
    page.getByRole('button', { name: 'Изменить порядок ' + symbol });
  const start = await handle('RUB').boundingBox();
  const end = await handle('EUR').boundingBox();
  if (!start || !end) {
    throw new Error('Expected both drag handles to be visible');
  }
  const x = start.x + start.width / 2,
    top = start.y + start.height / 2,
    bottom = end.y + end.height / 2;
  if (isMobile) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y: top }],
    });
    for (const y of [top + 8, (top + bottom) / 2, bottom]) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y }],
      });
    }
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    });
    await session.detach();
  } else {
    await page.mouse.move(x, top);
    await page.mouse.down();
    await page.mouse.move(x, bottom, { steps: 8 });
    await page.mouse.up();
  }
  await expect(page).toHaveURL(
    /amount=100&from=USD&to=EUR%2CRUB%2Ccrypto%3Abitcoin/,
  );
  await page.goto('/');
  await expect(page.getByRole('listitem').first()).toContainText('EUR');
  await handle('RUB').focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.getByRole('listitem').first()).toContainText('RUB');
});

test('removes results on the main screen, undoes the last removal and persists it', async ({
  page,
}) => {
  const remove = (code: string) =>
    page.getByRole('button', { name: 'Убрать ' + code, exact: true });
  await remove('EUR').click();
  await expect(page).toHaveURL(/from=USD&to=RUB%2Ccrypto%3Abitcoin/);
  await page.getByRole('button', { name: 'Отменить' }).click();
  await expect(page).toHaveURL(/to=RUB%2CEUR%2Ccrypto%3Abitcoin/);
  for (const code of ['EUR', 'BTC', 'RUB']) await remove(code).click();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await page.getByRole('button', { name: 'Отменить' }).click();
  await expect(remove('RUB')).toBeVisible();
  await remove('RUB').click();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Выбрать валюты' }),
  ).toBeVisible();
});

test('reload restores the latest saved selection even with an old URL and no rates cache', async ({
  page,
}) => {
  await expect(page.getByText('9 000 RUB')).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem(
      'fx-multi-state',
      JSON.stringify({
        base: 'fiat:EUR',
        targets: ['fiat:VND', 'crypto:ethereum', 'fiat:RUB'],
        locale: 'ru',
      }),
    );
    localStorage.removeItem('fx-multi-rates-frankfurter-v2');
  });
  await page.reload();
  await expect(page).toHaveURL(/from=EUR&to=VND%2Ccrypto%3Aethereum%2CRUB/);
  await page.goto('/?from=USD&to=RUB&locale=ru');
  await expect(page.getByText('9 000 RUB')).toBeVisible();
  await page.getByLabel('Сумма').fill('200');
  await page.goto('/');
  await expect(page).toHaveURL(/from=EUR&to=VND%2Ccrypto%3Aethereum%2CRUB/);
});

test('incomplete rates do not remove saved currencies', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem(
      'fx-multi-state',
      JSON.stringify({
        base: 'fiat:USD',
        targets: ['fiat:JPY', 'crypto:solana', 'fiat:RUB'],
        locale: 'ru',
      }),
    );
  });
  await page.goto('/');
  await expect(page.getByText('9 000 RUB')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await page.reload();
  await expect(page).toHaveURL(/to=JPY%2Ccrypto%3Asolana%2CRUB/);
});
