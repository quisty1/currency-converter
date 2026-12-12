import { useRef } from 'react';
import {
  Autocomplete,
  Box,
  Card,
  createFilterOptions,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { CurrencyAvatar } from './CurrencyAvatar';
import { currencyName, useI18n } from '../i18n/I18nProvider';
import { assetCode, parseAmount } from '../domain/currency';
import type { RatesPayload } from '../domain/types';
import { useSettings } from '../store/settings';

export function ConverterHero({
  payload,
  codes,
}: {
  payload?: RatesPayload;
  codes: string[];
}) {
  const { locale, t } = useI18n();
  const { amount, base, setAmount, setBase } = useSettings();
  const input = useRef<HTMLInputElement>(null);
  const invalid = amount.trim() !== '' && parseAmount(amount, locale) == null;
  const filter = createFilterOptions<string>({
    stringify: (code) =>
      assetCode(code, payload) + ' ' + currencyName(locale, code, payload),
  });
  return (
    <Card
      id="converter"
      elevation={0}
      sx={(theme) => ({
        p: { xs: 2, sm: 3 },
        color: 'white',
        background:
          theme.palette.mode === 'dark'
            ? '#2e54ca'
            : 'linear-gradient(105deg, #294bc1, #246590)',
      })}
    >
      <Typography
        component="label"
        htmlFor="source-amount"
        variant="body2"
        fontWeight={600}
      >
        {t('amount')}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) clamp(128px, 35%, 180px)',
          gap: { xs: 1, sm: 2 },
          alignItems: 'start',
          mt: 1,
        }}
      >
        <TextField
          fullWidth
          id="source-amount"
          inputRef={input}
          value={amount}
          placeholder="0"
          onChange={(event) => setAmount(event.target.value)}
          error={invalid}
          helperText={invalid && t('invalidAmount')}
          inputProps={{ inputMode: 'decimal' }}
          InputProps={{
            endAdornment: amount && (
              <InputAdornment position="end">
                <IconButton
                  aria-label={t('clear')}
                  onClick={() => {
                    setAmount('');
                    input.current?.focus();
                  }}
                  sx={{ color: 'inherit', width: 44, height: 44 }}
                >
                  <CloseRounded fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              color: 'white',
              height: 56,
              fontSize: { xs: 28, sm: 34 },
              fontWeight: 700,
              bgcolor: 'rgba(255,255,255,.09)',
              borderRadius: '12px',
              pr: 0.5,
              '& fieldset': { borderColor: 'rgba(255,255,255,.5)' },
              '&:hover fieldset, &.Mui-focused fieldset': {
                borderColor: 'white',
              },
            },
            '& .MuiInputAdornment-root': { color: 'white', ml: 0 },
            '& .MuiFormHelperText-root.Mui-error': { color: '#ffe1e1' },
          }}
        />
        <Autocomplete
          disableClearable
          value={base}
          options={codes}
          onChange={(_, code) => setBase(code)}
          getOptionKey={(code) => code}
          getOptionLabel={(code) => assetCode(code, payload)}
          filterOptions={filter}
          slotProps={{
            popper: {
              placement: 'bottom-end',
              sx: { minWidth: 'min(280px, 90vw)' },
            },
          }}
          renderOption={(props, code) => {
            const { key, ...rest } = props;
            return (
              <Box key={key} component="li" {...rest} sx={{ gap: 1.5 }}>
                <CurrencyAvatar code={code} payload={payload} size={28} />
                <Box>
                  <b>{assetCode(code, payload)}</b>
                  <Typography variant="caption" display="block">
                    {currencyName(locale, code, payload)}
                  </Typography>
                </Box>
              </Box>
            );
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              InputProps={{
                ...params.InputProps,
                startAdornment: (
                  <InputAdornment position="start">
                    <CurrencyAvatar code={base} payload={payload} size={24} />
                  </InputAdornment>
                ),
              }}
              inputProps={{ ...params.inputProps, 'aria-label': t('from') }}
            />
          )}
          sx={{
            '&.MuiAutocomplete-hasPopupIcon .MuiOutlinedInput-root': { pr: 4 },
            '& .MuiAutocomplete-endAdornment': { right: 5 },
            '& .MuiOutlinedInput-root': {
              height: 56,
              bgcolor: 'background.paper',
              borderRadius: '12px',
              fontWeight: 700,
            },
          }}
        />
      </Box>
    </Card>
  );
}
