import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  Skeleton,
  Tooltip,
  Typography,
} from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { useCurrencyRemoval } from '../store/useCurrencyRemoval';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { assetCode, convert, parseAmount, unitRate } from '../domain/currency';
import type { RatesPayload } from '../domain/types';
import { CurrencySortContext, SortableCurrencyRow } from './CurrencySorting';
import { CurrencyAvatar } from './CurrencyAvatar';
import { currencyName, formatValue, useI18n } from '../i18n/I18nProvider';
import { useSettings } from '../store/settings';

interface ResultProps {
  payload?: RatesPayload;
  loading: boolean;
}

function ResultRow({
  code,
  payload,
  loading,
  onRemove,
}: ResultProps & { code: string; onRemove: () => void }) {
  const { locale, t } = useI18n();
  const { amount, base, setBase } = useSettings();
  const symbol = assetCode(code, payload);
  const number = parseAmount(amount, locale);
  const value = number === null ? null : convert(number, base, code, payload);
  const rate = unitRate(base, code, payload);
  const [feedback, setFeedback] = useState<'copied' | 'copyFailed' | null>(
    null,
  );
  const copy = async () => {
    if (value == null) return;
    try {
      await navigator.clipboard.writeText(
        formatValue(locale, value, code, payload),
      );
      setFeedback('copied');
    } catch {
      setFeedback('copyFailed');
    }
    window.setTimeout(() => setFeedback(null), 2400);
  };
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        display: 'grid',
        gridTemplateColumns: {
          xs: '88px minmax(0, 1fr) 88px',
          sm: 'minmax(160px, 1fr) minmax(0, 1fr) 88px',
        },
        '@media (max-width: 383px)': {
          gridTemplateColumns: '100px minmax(0,1fr)',
          gridTemplateAreas: '"currency value" "actions value"',
          '& > :nth-child(1)': { gridArea: 'currency' },
          '& > :nth-child(2)': { gridArea: 'value' },
          '& > :nth-child(3)': { gridArea: 'actions' },
          rowGap: 0,
        },
        alignItems: 'center',
        gap: { xs: 0.25, sm: 2 },
        pr: { xs: 0, sm: 2 },
        pl: { xs: 0, sm: 0.5 },
        py: 1,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Tooltip title={t('useAsBase', { code: symbol })}>
          <Button
            aria-label={t('useAsBase', { code: symbol })}
            onClick={() => setBase(code)}
            sx={{
              display: 'inline-flex',
              gap: { xs: 0.5, sm: 0.75 },
              px: { xs: 0.5, sm: 0.75 },
              minWidth: 44,
              minHeight: 44,
              maxWidth: '100%',
              bgcolor: 'action.hover',
              borderRadius: '12px',
              '&:hover': { bgcolor: 'action.selected' },
              '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: 2 },
            }}
          >
            <CurrencyAvatar code={code} payload={payload} size={24} />
            <Typography
              component="span"
              variant="body2"
              color="text.primary"
              fontWeight={700}
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {symbol}
            </Typography>
            <SwapHorizRounded sx={{ fontSize: 16, flexShrink: 0 }} />
          </Button>
        </Tooltip>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: { xs: 'none', sm: 'block' }, mt: 0.25, pl: 0.75 }}
        >
          {currencyName(locale, code, payload)}
        </Typography>
      </Box>
      <Box sx={{ textAlign: 'right', minWidth: 0, overflowWrap: 'anywhere' }}>
        {loading && !payload ? (
          <Skeleton />
        ) : (
          <Typography
            component="div"
            fontWeight={750}
            sx={{
              fontVariantNumeric: 'tabular-nums',
              fontSize: { xs: 14, sm: 22 },
              lineHeight: 1.25,
            }}
          >
            {formatValue(locale, value, code, payload)}
          </Typography>
        )}
        {(!loading || rate != null) && (
          <Typography display="block" variant="caption" color="text.secondary">
            {rate == null
              ? t('noRate')
              : t('rate', {
                  from: assetCode(base, payload),
                  value: formatValue(locale, rate, code, payload),
                })}
          </Typography>
        )}
        <Typography role="status" variant="caption">
          {feedback && t(feedback)}
        </Typography>
      </Box>
      <Box
        sx={{
          display: 'flex',
          // Bring the visible icons together without shrinking their touch targets.
          '& > span .MuiIconButton-root': {
            justifyContent: { xs: 'flex-end', sm: 'center' },
            pr: { xs: 0.75, sm: 1 },
          },
          '& > .MuiIconButton-root': {
            justifyContent: { xs: 'flex-start', sm: 'center' },
            pl: { xs: 0.75, sm: 1 },
          },
        }}
      >
        <Tooltip title={t('copy')}>
          <span>
            <IconButton
              disabled={value == null}
              aria-label={t('copy') + ' ' + symbol}
              onClick={() => void copy()}
              sx={{ width: 44, height: 44 }}
            >
              {feedback === 'copied' ? (
                <CheckRounded fontSize="small" />
              ) : (
                <ContentCopyRounded fontSize="small" />
              )}
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={t('remove') + ' ' + symbol}>
          <IconButton
            aria-label={t('remove') + ' ' + symbol}
            onClick={onRemove}
            sx={{ width: 44, height: 44, '&:hover': { color: 'error.main' } }}
          >
            <DeleteOutlineRounded fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );
}

export function ResultsList(props: ResultProps) {
  const { targets, base } = useSettings();
  const { t } = useI18n();
  const { removed, remove, undo } = useCurrencyRemoval();
  const visible = targets.filter((code) => code !== base);
  return (
    <>
      {visible.length > 0 && (
        <CurrencySortContext items={visible}>
          <Box
            component="ul"
            sx={{
              m: 0,
              p: 0,
              listStyle: 'none',
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: '16px',
              overflow: 'hidden',
              '& > li + li': { borderTop: 1, borderColor: 'divider' },
            }}
          >
            {visible.map((code) => (
              <SortableCurrencyRow
                key={code}
                code={code}
                symbol={assetCode(code, props.payload)}
              >
                <ResultRow
                  code={code}
                  {...props}
                  onRemove={() => remove(code)}
                />
              </SortableCurrencyRow>
            ))}
          </Box>
        </CurrencySortContext>
      )}
      {removed && (
        <Alert
          severity="info"
          role="status"
          sx={{
            position: 'sticky',
            bottom: 8,
            mt: 1,
            zIndex: 1,
            alignItems: 'center',
          }}
          action={
            <Button color="inherit" onClick={undo}>
              {t('undo')}
            </Button>
          }
        >
          {t('removed', { code: assetCode(removed, props.payload) })}
        </Alert>
      )}
    </>
  );
}
