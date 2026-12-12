import { useState } from 'react';
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { CurrencySortContext, SortableCurrencyRow } from './CurrencySorting';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { assetCode, cryptoCodes, fiatCodes } from '../domain/currency';
import type { RatesPayload } from '../domain/types';
import { currencyName, useI18n } from '../i18n/I18nProvider';
import { useCurrencyRemoval } from '../store/useCurrencyRemoval';
import { useSettings } from '../store/settings';
import { CurrencyAvatar } from './CurrencyAvatar';

interface ChoiceProps {
  code: string;
  payload?: RatesPayload;
  checked: boolean;
  source?: boolean;
  onChange: () => void;
}
function CurrencyChoice({
  code,
  payload,
  checked,
  source,
  onChange,
}: ChoiceProps) {
  const { locale, t } = useI18n();
  const symbol = assetCode(code, payload);
  return (
    <Box
      component={source ? 'div' : 'label'}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        flex: 1,
        minWidth: 0,
        minHeight: 52,
        px: 1,
        cursor: source ? 'default' : 'pointer',
        borderRadius: '8px',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <CurrencyAvatar code={code} payload={payload} size={30} />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography fontWeight={700}>{symbol}</Typography>
        <Typography variant="caption" color="text.secondary">
          {currencyName(locale, code, payload)}
        </Typography>
      </Box>
      {source ? (
        <Typography variant="caption" color="text.secondary">
          {t('source')}
        </Typography>
      ) : (
        <Checkbox
          checked={checked}
          onChange={onChange}
          inputProps={{
            'aria-label': t(checked ? 'remove' : 'add') + ' ' + symbol,
          }}
        />
      )}
    </Box>
  );
}

export function CurrencyManager({
  open,
  onClose,
  payload,
}: {
  open: boolean;
  onClose: () => void;
  payload?: RatesPayload;
}) {
  const { locale, t } = useI18n();
  const { base, targets, setTargets } = useSettings();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down('sm'));
  const [tab, setTab] = useState<'fiat' | 'crypto'>('fiat');
  const [search, setSearch] = useState('');
  const { removed, remove, undo } = useCurrencyRemoval();
  const selected = targets.filter((code) => code !== base);
  const query = search.trim().toLocaleLowerCase(locale);
  const matches = (code: string) =>
    !query ||
    (assetCode(code, payload) + ' ' + currencyName(locale, code, payload))
      .toLocaleLowerCase(locale)
      .includes(query);
  const fiat = fiatCodes(payload),
    crypto = cryptoCodes(payload);
  const catalog = (
    query ? [...fiat, ...crypto] : tab === 'fiat' ? fiat : crypto
  ).filter((code) => !selected.includes(code) && matches(code));
  const visible = selected.filter(matches);
  const add = (code: string) => setTargets([...selected, code]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      aria-labelledby="currency-manager-title"
      PaperProps={{ sx: { height: fullScreen ? '100%' : 'min(720px, 85dvh)' } }}
    >
      <DialogTitle id="currency-manager-title">{t('manageTitle')}</DialogTitle>
      <Box sx={{ px: { xs: 2, sm: 3 }, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          autoFocus={!fullScreen}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('search')}
          inputProps={{ 'aria-label': t('search') }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded />
              </InputAdornment>
            ),
          }}
        />
      </Box>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 1 }}>
        {visible.length > 0 && (
          <>
            <Typography component="h2" variant="subtitle2" sx={{ py: 1 }}>
              {t('selected')} · {selected.length}
            </Typography>
            <CurrencySortContext items={visible}>
              <List disablePadding>
                {visible.map((code) => (
                  <SortableCurrencyRow
                    key={code}
                    code={code}
                    symbol={assetCode(code, payload)}
                  >
                    <CurrencyChoice
                      code={code}
                      payload={payload}
                      checked
                      onChange={() => remove(code)}
                    />
                  </SortableCurrencyRow>
                ))}
              </List>
            </CurrencySortContext>
          </>
        )}
        {!query && (
          <Tabs
            value={tab}
            onChange={(_, value: 'fiat' | 'crypto') => setTab(value)}
            variant="fullWidth"
            aria-label={t('allCurrencies')}
            sx={{ mt: 1, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab value="fiat" label={t('fiat')} />
            <Tab value="crypto" label={t('crypto')} />
          </Tabs>
        )}
        <List disablePadding>
          {catalog.map((code) => (
            <li key={code}>
              <CurrencyChoice
                code={code}
                payload={payload}
                source={code === base}
                checked={false}
                onChange={() => add(code)}
              />
            </li>
          ))}
        </List>
        {!visible.length && !catalog.length && (
          <Typography textAlign="center" color="text.secondary" py={3}>
            {t('empty')}
          </Typography>
        )}
      </DialogContent>
      {removed && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ px: 2, pt: 1 }}
        >
          <Typography role="status" variant="body2">
            {t('removed', { code: assetCode(removed, payload) })}
          </Typography>
          <Button onClick={undo}>{t('undo')}</Button>
        </Stack>
      )}
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose} variant="contained" size="large" fullWidth>
          {t('done')}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
