export const endpoint = 'https://api.frankfurter.dev/v2/rates';
export const rows = (rates: Record<string, number>, date = '2026-01-01') =>
  Object.entries(rates).map(([quote, rate]) => ({
    date,
    base: 'USD',
    quote,
    rate,
  }));
export const fiat = rows({ USD: 1, EUR: 0.9, RUB: 90 });
export const crypto = rows({ BTC: 0.00001, ETH: 0.00025 });
