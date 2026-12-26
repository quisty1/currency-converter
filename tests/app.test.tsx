import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import App from '../src/App';
import { useSettings } from '../src/store/settings';

import { endpoint, fiat, crypto } from './frankfurter';
const server = setupServer(
  http.get(endpoint, () => HttpResponse.json([...fiat, ...crypto])),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderApp() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
}

describe('App rate states and controls', () => {
  beforeEach(() => {
    localStorage.clear();
    history.replaceState(
      null,
      '',
      '/?amount=100&from=USD&to=RUB,EUR,BTC&locale=en',
    );
    useSettings.setState({
      amount: '100',
      base: 'fiat:USD',
      targets: ['fiat:RUB', 'fiat:EUR', 'crypto:bitcoin'],
      locale: 'en',
      theme: 'system',
    });
  });

  it('shows successful data and separate freshness timestamps', async () => {
    renderApp();
    expect(await screen.findByText('9,000 RUB')).toBeVisible();
    expect(screen.getByText(/Fiat:/)).toHaveTextContent('Crypto:');
    expect(screen.getByText(/Last checked:/)).toBeVisible();
  });

  it('warns on crypto-only failure and preserves fiat results', async () => {
    server.use(http.get(endpoint, () => HttpResponse.json(fiat)));
    renderApp();
    expect(await screen.findByText('Crypto rates unavailable')).toBeVisible();
    expect(screen.getByText('9,000 RUB')).toBeVisible();
    expect(screen.queryByText('Live rates')).not.toBeInTheDocument();
  });

  it('refreshes and clears a transient provider warning', async () => {
    let calls = 0;
    server.use(
      http.get(endpoint, () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(fiat)
          : HttpResponse.json([...fiat, ...crypto]);
      }),
    );
    const user = userEvent.setup();
    renderApp();
    expect(await screen.findByText('Crypto rates unavailable')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Refresh rates' }));
    await waitFor(() =>
      expect(
        screen.queryByText('Crypto rates unavailable'),
      ).not.toBeInTheDocument(),
    );
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('uses a result as the base without losing other targets', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText('9,000 RUB');
    await user.click(screen.getByRole('button', { name: 'Convert from RUB' }));
    expect(useSettings.getState().base).toBe('fiat:RUB');
    expect(useSettings.getState().targets).toEqual([
      'fiat:USD',
      'fiat:EUR',
      'crypto:bitcoin',
    ]);
    expect(await screen.findByText('1.1111 USD')).toBeVisible();
  });

  it('keeps stale cached results visible when Frankfurter is offline', async () => {
    localStorage.setItem(
      'fx-multi-rates-frankfurter-v2',
      JSON.stringify({
        fetchedAt: Date.now() - 86400000,
        rows: [...fiat, ...crypto],
      }),
    );
    server.use(
      http.get(endpoint, () => new HttpResponse(null, { status: 503 })),
    );
    renderApp();
    expect(await screen.findByText('9,000 RUB')).toBeVisible();
    expect(
      await screen.findByText(
        'Could not refresh rates. Using saved data.',
        {},
        { timeout: 7000 },
      ),
    ).toBeVisible();
    expect(screen.queryByText(/Using rate from/)).not.toBeInTheDocument();
    expect(screen.getByText(/Last checked:/)).toHaveTextContent('Crypto:');
  }, 10000);

  it('shows a total failure when no cache exists', async () => {
    server.use(
      http.get(endpoint, () => new HttpResponse(null, { status: 503 })),
    );
    renderApp();
    expect(
      await screen.findByText(
        'Could not load rates. Check your connection and try again.',
        {},
        { timeout: 7000 },
      ),
    ).toBeVisible();
    expect(screen.queryByText('Updating rates…')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeVisible();
  }, 10000);
});
