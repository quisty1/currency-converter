import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { fetchRates, loadRatesCache } from '../src/api/rates';
import { convert, migrateAsset } from '../src/domain/currency';
import { endpoint, fiat, crypto, rows } from './frankfurter';

const server = setupServer(
  http.get(endpoint, () => HttpResponse.json([...fiat, ...crypto])),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

it('uses one USD snapshot and keeps crypto units and legacy IDs', async () => {
  const requests: string[] = [];
  server.use(
    http.get(endpoint, ({ request }) => {
      requests.push(request.url);
      return HttpResponse.json([
        ...fiat,
        ...rows({ GEL: 2.5 }),
        ...rows({ BTC: 0.00001, USDT: 1.0001, AVAX: 0.1 }, '2025-12-31'),
      ]);
    }),
  );
  const data = await fetchRates();
  expect(requests).toEqual([endpoint + '?base=USD']);
  expect(convert(1, 'GEL', 'RUB', data)).toBe(36);
  expect(convert(1, 'crypto:bitcoin', 'USD', data)).toBeCloseTo(100000);
  expect(data.rates['crypto:tether']).toBe(1.0001);
  expect(migrateAsset('AVAX', data)).toBe('crypto:avalanche-2');
  expect(data.dates?.['crypto:bitcoin']).toBe('2025-12-31');
  expect(data.dates?.['fiat:GEL']).toBe('2026-01-01');
  expect(loadRatesCache()).toEqual(data);
});
it('does not mix previous sources or missing quotes into new data', async () => {
  localStorage.setItem(
    'fx-multi-rates',
    JSON.stringify({ rates: { 'fiat:RUB': 10 } }),
  );
  expect(loadRatesCache()).toBeUndefined();
  await fetchRates();
  server.use(http.get(endpoint, () => HttpResponse.json(fiat)));
  expect((await fetchRates()).failedSources).toEqual(['crypto']);
  expect(loadRatesCache()?.rates['crypto:bitcoin']).toBeUndefined();
  server.use(http.get(endpoint, () => HttpResponse.json(crypto)));
  expect((await fetchRates()).failedSources).toEqual(['fiat']);
});
it('keeps a valid snapshot after an invalid response or network error', async () => {
  const initial = await fetchRates();
  for (const invalid of [
    [],
    rows({ USD: 1 }),
    rows({ GEL: 0 }),
    rows({ RUB: 90 }, 'bad'),
    [{ ...fiat[1], base: 'EUR' }],
  ]) {
    server.use(http.get(endpoint, () => HttpResponse.json(invalid)));
    await expect(fetchRates()).rejects.toThrow();
  }
  server.use(http.get(endpoint, () => new HttpResponse(null, { status: 503 })));
  await expect(fetchRates()).rejects.toThrow('503');
  expect(loadRatesCache()).toEqual(initial);
});
