import { useState } from 'react';
import { Avatar } from '@mui/material';
import type { RatesPayload } from '../domain/types';
import { flagUrl } from '../domain/currencyCountry';
import { assetCode } from '../domain/currency';

export function CurrencyAvatar({
  code,
  payload,
  size = 42,
}: {
  code: string;
  payload?: RatesPayload | null;
  size?: number;
}) {
  const [loadedSrc, setLoadedSrc] = useState<string>();
  const symbol = assetCode(code, payload);
  const crypto = code.startsWith('crypto:');
  const src = crypto
    ? payload?.cryptoMeta[code]?.image || undefined
    : flagUrl(symbol);
  // Keep the currency recognizable while loading its image or working offline.
  const mark = crypto
    ? { BTC: '₿', ETH: 'Ξ' }[symbol] || symbol.slice(0, 2)
    : new Intl.NumberFormat('en', {
        style: 'currency',
        currency: symbol,
        currencyDisplay: 'narrowSymbol',
      })
        .formatToParts(0)
        .find((part) => part.type === 'currency')?.value;
  return (
    <Avatar
      aria-hidden="true"
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        bgcolor: crypto ? 'secondary.main' : 'primary.main',
        color: crypto ? 'secondary.contrastText' : 'primary.contrastText',
        fontWeight: 750,
        fontSize: (mark?.length || 1) > 1 ? size * 0.36 : size * 0.62,
      }}
    >
      {(!src || loadedSrc !== src) && mark}
      {src && (
        <img
          key={src}
          src={src}
          alt=""
          onLoad={() => setLoadedSrc(src)}
          onError={() => setLoadedSrc(undefined)}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: loadedSrc === src ? 1 : 0,
          }}
        />
      )}
    </Avatar>
  );
}
