import { z } from 'zod';
import type { CryptoMeta, RatesPayload } from '../domain/types';
import { cryptoId, fiatId } from '../domain/currency';

const RATES_KEY = 'fx-multi-rates-frankfurter-v2';
const rowsSchema = z
  .array(
    z.object({
      base: z.literal('USD'),
      quote: z.string().regex(/^[A-Z0-9]{2,10}$/),
      date: z.iso.date(),
      rate: z.number().positive(),
    }),
  )
  .min(1);

// Frankfurter /v2/currencies crypto symbols mapped to existing bookmark IDs.
const coins: Record<string, [string, string]> = {
  AAVE: ['aave', 'Aave'],
  ADA: ['cardano', 'Cardano'],
  ALGO: ['algorand', 'Algorand'],
  APT: ['aptos', 'Aptos'],
  ARB: ['arbitrum', 'Arbitrum'],
  ATOM: ['cosmos', 'Cosmos'],
  AVAX: ['avalanche-2', 'Avalanche'],
  AXS: ['axie-infinity', 'Axie Infinity'],
  BCH: ['bitcoin-cash', 'Bitcoin Cash'],
  BTC: ['bitcoin', 'Bitcoin'],
  CHZ: ['chiliz', 'Chiliz'],
  CRV: ['curve-dao-token', 'Curve DAO'],
  DOT: ['polkadot', 'Polkadot'],
  ENA: ['ethena', 'Ethena'],
  ETC: ['ethereum-classic', 'Ethereum Classic'],
  ETH: ['ethereum', 'Ethereum'],
  FIL: ['filecoin', 'Filecoin'],
  HBAR: ['hedera-hashgraph', 'Hedera'],
  ICP: ['internet-computer', 'Internet Computer'],
  LINK: ['chainlink', 'Chainlink'],
  LTC: ['litecoin', 'Litecoin'],
  MANA: ['decentraland', 'Decentraland'],
  NEAR: ['near', 'NEAR Protocol'],
  ONDO: ['ondo-finance', 'Ondo'],
  POL: ['polygon-ecosystem-token', 'Polygon'],
  SNX: ['havven', 'Synthetix'],
  SOL: ['solana', 'Solana'],
  SUI: ['sui', 'Sui'],
  UNI: ['uniswap', 'Uniswap'],
  USDC: ['usd-coin', 'USD Coin'],
  USDT: ['tether', 'Tether'],
  XLM: ['stellar', 'Stellar'],
  XRP: ['ripple', 'XRP'],
  XTZ: ['tezos', 'Tezos'],
  ZEC: ['zcash', 'Zcash'],
};

function parseRates(
  rows: z.infer<typeof rowsSchema>,
  fetchedAt: number,
): RatesPayload {
  const base = fiatId('USD');
  const rates: Record<string, number> = { [base]: 1 };
  const dates: Record<string, string> = {};
  const cryptoMeta: Record<string, CryptoMeta> = {};
  for (const { quote, rate, date } of rows) {
    if (quote === 'USD') continue;
    const coin = coins[quote];
    if (!coin && !/^[A-Z]{3}$/.test(quote)) continue;
    const id = coin ? cryptoId(coin[0]) : fiatId(quote);
    if (dates[id] && dates[id] >= date) continue;
    if (coin) {
      cryptoMeta[id] = { id: coin[0], name: coin[1], symbol: quote, image: '' };
    }
    // All rows, including crypto, already represent units per dollar.
    rates[id] = rate;
    dates[id] = date;
  }
  const fiat = Object.keys(dates).some((id) => id.startsWith('fiat:'));
  const crypto = Object.keys(cryptoMeta).length > 0;
  if (!fiat && !crypto) throw new Error('No usable Frankfurter rates');
  return {
    base,
    rates,
    dates,
    cryptoMeta,
    fetchedAt,
    date: Object.values(dates).sort()[0],
    fiatStatus: fiat ? 'success' : 'error',
    cryptoStatus: crypto ? 'success' : 'error',
    failedSources: !fiat ? ['fiat'] : !crypto ? ['crypto'] : [],
  };
}

export async function fetchRates(signal?: AbortSignal): Promise<RatesPayload> {
  const response = await fetch(
    'https://api.frankfurter.dev/v2/rates?base=USD',
    { signal },
  );
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const rows = rowsSchema.parse(await response.json());
  const fetchedAt = Date.now();
  const result = parseRates(rows, fetchedAt);
  try {
    localStorage.setItem(RATES_KEY, JSON.stringify({ rows, fetchedAt }));
  } catch {
    // Storage may be disabled.
  }
  return result;
}

export function loadRatesCache(): RatesPayload | undefined {
  try {
    const value = localStorage.getItem(RATES_KEY);
    if (!value) return;
    const { rows, fetchedAt } = z
      .object({ rows: rowsSchema, fetchedAt: z.number().positive() })
      .parse(JSON.parse(value));
    return parseRates(rows, fetchedAt);
  } catch {
    return undefined;
  }
}
