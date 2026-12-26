import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  CssBaseline,
  Stack,
  ThemeProvider,
  Typography,
  useMediaQuery,
} from '@mui/material';
import EditOutlined from '@mui/icons-material/EditOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import WifiRounded from '@mui/icons-material/WifiRounded';
import CloudOffRounded from '@mui/icons-material/CloudOffRounded';
import { fetchRates, loadRatesCache } from './api/rates';
import {
  CACHE_TTL_MS,
  cryptoCodes,
  fiatCodes,
  urlAsset,
} from './domain/currency';
import { createAppTheme } from './theme';
import {
  resolvePendingLegacyUrl,
  urlHasInvalidSettings,
  useSettings,
} from './store/settings';
import { I18nProvider, formatDate, useI18n } from './i18n/I18nProvider';
import { Header } from './components/Header';
import { ConverterHero } from './components/ConverterHero';
import { ResultsList } from './components/ResultsList';
import { CurrencyManager } from './components/CurrencyManager';

export function AppContent() {
  const { t, locale } = useI18n();
  const { amount, base, targets, theme, setBase, setTargets } = useSettings();
  const [managerOpen, setManagerOpen] = useState(false);
  const [urlCorrected, setUrlCorrected] = useState(urlHasInvalidSettings);
  const query = useQuery({
    queryKey: ['rates'],
    queryFn: ({ signal }) => fetchRates(signal),
    refetchInterval: CACHE_TTL_MS,
    initialData: () => loadRatesCache(),
    initialDataUpdatedAt: () => loadRatesCache()?.fetchedAt,
    staleTime: CACHE_TTL_MS,
    retry: 2,
    refetchOnWindowFocus: true,
  });
  const payload = query.data;
  const codes = useMemo(
    () => [...new Set([...fiatCodes(payload), ...cryptoCodes(payload)])],
    [payload],
  );

  useEffect(() => {
    if (!payload) return;
    // A successful rates response can still omit selected currencies.
    const pending = resolvePendingLegacyUrl(payload);
    if (!pending) return;
    if (pending.base) setBase(pending.base);
    if (pending.targets?.length) setTargets(pending.targets);
    window.setTimeout(() => setUrlCorrected(true), 0);
  }, [payload, setBase, setTargets]);

  useEffect(() => {
    // Mirror the current conversion in the URL without adding history entries.
    const params = new URLSearchParams();
    params.set('amount', amount);
    params.set('from', urlAsset(base));
    const visible = targets.filter((code) => code !== base);
    params.set('to', visible.map(urlAsset).join(','));
    params.set('locale', locale);
    if (theme !== 'system') params.set('theme', theme);
    const next = `${location.pathname}?${params}`;
    if (`${location.pathname}${location.search}` !== next) {
      history.replaceState(null, '', next);
    }
  }, [amount, base, targets, locale, theme]);
  useEffect(() => {
    document.documentElement.lang = locale;
    const title =
      locale === 'ru'
        ? 'FX Multi — конвертер валют'
        : 'FX Multi — currency converter';
    const description =
      locale === 'ru'
        ? 'Конвертер фиатных валют и криптовалют с несколькими результатами.'
        : 'Fiat and crypto converter with multiple results.';
    document.title = title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', description);
    document
      .querySelector('meta[property="og:title"]')
      ?.setAttribute('content', title);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute('content', description);
  }, [locale]);

  const cached = Boolean(payload && (query.isError || query.isPaused));
  const failed = !payload && (query.isError || query.isPaused);
  const empty = targets.every((code) => code === base);
  const lastCheck =
    payload && formatDate(locale, new Date(payload.fetchedAt).toISOString());
  // When a selection spans publication days, show the full range in UTC.
  const publication = (prefix: string) => {
    const days = [
      ...new Set(
        [base, ...targets]
          .filter((id) => id.startsWith(prefix))
          .map((id) => payload?.dates?.[id])
          .filter((day): day is string => Boolean(day)),
      ),
    ].sort();
    if (!days.length || !payload) return;
    if (
      days.length === 1 &&
      days[0] === new Date(payload.fetchedAt).toISOString().slice(0, 10)
    ) {
      return lastCheck;
    }
    const fmt = new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeZone: 'UTC',
    });
    return days.length === 1
      ? fmt.format(new Date(days[0]))
      : fmt.formatRange(new Date(days[0]), new Date(days[days.length - 1]));
  };
  const fiatDay = publication('fiat:');
  const cryptoDay = publication('crypto:');
  const freshness = lastCheck
    ? [
        fiatDay && t('fiatUpdated', { date: fiatDay }),
        cryptoDay && t('cryptoUpdated', { date: cryptoDay }),
        t('checkedAt', { date: lastCheck }),
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <>
      <CssBaseline />
      <Box
        component="a"
        href="#converter"
        sx={{
          position: 'fixed',
          top: 8,
          left: 8,
          zIndex: 2000,
          transform: 'translateY(-150%)',
          '&:focus': { transform: 'none' },
          bgcolor: 'background.paper',
          p: 1,
          borderRadius: 1,
        }}
      >
        {t('skip')}
      </Box>
      <Container maxWidth="md" sx={{ pb: 8 }}>
        <Header />
        <Box component="main">
          <ConverterHero payload={payload} codes={codes} />
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            mt={2}
            mb={1}
          >
            <Typography component="h1" variant="h6" fontWeight={700}>
              {t('results')}
            </Typography>
            <Button
              startIcon={<EditOutlined />}
              sx={{ minHeight: 44 }}
              onClick={() => setManagerOpen(true)}
            >
              {t('editList')}
            </Button>
          </Stack>
          {failed && (
            <Alert
              severity="error"
              sx={{ mb: 2 }}
              action={
                <Button color="inherit" onClick={() => void query.refetch()}>
                  {t('retry')}
                </Button>
              }
            >
              {t('totalError')}
            </Alert>
          )}
          {cached && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t('error')}
            </Alert>
          )}
          {urlCorrected && (
            <Alert severity="info" sx={{ mb: 2 }}>
              {t('invalidUrl')}
            </Alert>
          )}
          {!cached && payload?.fiatStatus === 'error' && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t('fiatUnavailable')}
            </Alert>
          )}
          {!cached && payload?.cryptoStatus === 'error' && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t('cryptoUnavailable')}
            </Alert>
          )}
          {empty && (
            <Stack alignItems="center" gap={1} py={3}>
              <Typography color="text.secondary">{t('noTargets')}</Typography>
              <Button variant="outlined" onClick={() => setManagerOpen(true)}>
                {t('choose')}
              </Button>
            </Stack>
          )}
          {!failed && (
            <ResultsList payload={payload} loading={query.isPending} />
          )}
          {!failed && (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              justifyContent="space-between"
              alignItems={{ sm: 'center' }}
              gap={1.5}
              mt={2.5}
            >
              <Stack
                direction="row"
                gap={1}
                alignItems="flex-start"
                sx={{ minWidth: 0, maxWidth: '100%' }}
              >
                {cached ? (
                  <CloudOffRounded fontSize="small" />
                ) : (
                  <WifiRounded fontSize="small" />
                )}
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  {query.isFetching ? t('loading') : freshness}
                </Typography>
              </Stack>
              <Button
                startIcon={
                  query.isFetching ? (
                    <CircularProgress size={17} />
                  ) : (
                    <RefreshRounded />
                  )
                }
                onClick={() => void query.refetch()}
                sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                disabled={query.isFetching}
              >
                {t('refresh')}
              </Button>
            </Stack>
          )}
        </Box>
      </Container>
      {managerOpen && (
        <CurrencyManager
          open
          onClose={() => setManagerOpen(false)}
          payload={payload}
        />
      )}
    </>
  );
}

export default function App() {
  const { locale, theme } = useSettings();
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const mode = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  const muiTheme = useMemo(() => createAppTheme(mode, locale), [mode, locale]);
  return (
    <ThemeProvider theme={muiTheme}>
      <I18nProvider locale={locale}>
        <AppContent />
      </I18nProvider>
    </ThemeProvider>
  );
}
