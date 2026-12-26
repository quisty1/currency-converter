import { create } from 'zustand';
import type {
  Locale,
  RatesPayload,
  SettingsState,
  ThemeMode,
} from '../domain/types';
import {
  fiatId,
  migrateAsset,
  normalizeAmount,
  parseAmount,
} from '../domain/currency';

const defaults: SettingsState = {
  theme: 'system',
  locale: 'ru',
  base: fiatId('GEL'),
  amount: '100',
  targets: ['USD', 'RUB', 'PLN', 'INR', 'TRY', 'PHP', 'EUR'].map(fiatId),
};

let pendingLegacyUrl: { from?: string; targets?: string[] } | undefined;
let pendingLegacyStorage: { from?: string; targets?: string[] } | undefined;

export function detectLocale(): Locale {
  return navigator.languages?.some((lang) =>
    lang.toLowerCase().startsWith('ru'),
  )
    ? 'ru'
    : 'en';
}

function savedSettings(): Partial<SettingsState> {
  try {
    return (
      (JSON.parse(
        localStorage.getItem('fx-multi-state') || '{}',
      ) as Partial<SettingsState> | null) ?? {}
    );
  } catch {
    return {};
  }
}

export function readSettings(saved = savedSettings()): SettingsState {
  pendingLegacyStorage = undefined;
  const savedBase = typeof saved.base === 'string' ? saved.base : undefined;
  const savedTargets = Array.isArray(saved.targets)
    ? saved.targets.filter(
        (value): value is string => typeof value === 'string',
      )
    : [];
  const migratedBase = savedBase ? migrateAsset(savedBase) : null;
  const migratedTargets = savedTargets
    .map((value) => migrateAsset(value))
    .filter((value): value is string => Boolean(value));
  if (
    (savedBase && !migratedBase) ||
    savedTargets.some((value) => !migrateAsset(value))
  ) {
    pendingLegacyStorage = {
      from: savedBase && !migratedBase ? savedBase : undefined,
      targets: savedTargets.length ? savedTargets : undefined,
    };
  }
  return {
    // Validate persisted values independently so one bad field cannot reset all settings.
    theme:
      saved.theme === 'light' ||
      saved.theme === 'dark' ||
      saved.theme === 'system'
        ? saved.theme
        : 'system',
    locale:
      saved.locale === 'ru' || saved.locale === 'en'
        ? saved.locale
        : detectLocale(),
    base: migratedBase || defaults.base,
    amount: typeof saved.amount === 'string' ? saved.amount : defaults.amount,
    targets:
      migratedTargets.length ||
      (Array.isArray(saved.targets) && !saved.targets.length)
        ? [...new Set(migratedTargets)]
        : defaults.targets,
  };
}

function initialSettings() {
  const saved = savedSettings();
  const params = new URLSearchParams(location.search);
  const navigation = performance.getEntriesByType?.('navigation')[0] as
    PerformanceNavigationTiming | undefined;
  // An automatic update reloads the old tab URL, which can lag behind storage.
  if (navigation?.type === 'reload' && Array.isArray(saved.targets)) {
    params.delete('to');
    if (typeof saved.base === 'string') params.delete('from');
  }
  return settingsFromUrl(readSettings(saved), params);
}

interface SettingsActions {
  setAmount: (amount: string) => void;
  setBase: (base: string) => void;
  setTargets: (targets: string[]) => void;
  setTheme: (theme: ThemeMode) => void;
  setLocale: (locale: Locale) => void;
  hydrateFromUrl: () => void;
}

function amountForLocale(state: SettingsState, locale: Locale) {
  if (state.locale === locale) return state.amount;
  const normalized = normalizeAmount(state.amount, state.locale);
  if (normalized == null) return state.amount;
  return locale === 'ru' ? normalized.replace('.', ',') : normalized;
}

export const useSettings = create<SettingsState & SettingsActions>((set) => ({
  ...initialSettings(),
  setAmount: (amount) => set({ amount }),
  setBase: (base) =>
    set((state) => ({
      base,
      targets: [
        ...new Set(
          state.targets.map((target) =>
            target === base ? state.base : target,
          ),
        ),
      ].filter((target) => target !== base),
    })),
  setTargets: (targets) => set({ targets: [...new Set(targets)] }),
  setTheme: (theme) => set({ theme }),
  setLocale: (locale) =>
    set((state) => ({ locale, amount: amountForLocale(state, locale) })),
  hydrateFromUrl: () => set((state) => settingsFromUrl(state)),
}));

export function settingsFromUrl(
  current: SettingsState,
  params = new URLSearchParams(location.search),
): SettingsState {
  // URL parameters override persisted settings to make converter states shareable.
  pendingLegacyUrl = undefined;
  if (pendingLegacyStorage) {
    pendingLegacyStorage = {
      from: params.has('from') ? undefined : pendingLegacyStorage.from,
      targets: params.has('to') ? undefined : pendingLegacyStorage.targets,
    };
    if (!pendingLegacyStorage.from && !pendingLegacyStorage.targets) {
      pendingLegacyStorage = undefined;
    }
  }
  const from = params.get('from');
  const to = params
    .get('to')
    ?.split(',')
    .map((code) => migrateAsset(code))
    .filter((code): code is string => Boolean(code));
  const rawTargets = params
    .get('to')
    ?.split(',')
    .map((code) => code.trim())
    .filter(Boolean);
  const unresolvedFrom = from && !migrateAsset(from) ? from : undefined;
  const hasUnresolvedTarget = rawTargets?.some((code) => !migrateAsset(code));
  if (unresolvedFrom || hasUnresolvedTarget) {
    pendingLegacyUrl = {
      from: unresolvedFrom,
      targets: hasUnresolvedTarget ? rawTargets : undefined,
    };
  }
  const requestedLocale = params.get('locale');
  const locale =
    requestedLocale === 'en' || requestedLocale === 'ru'
      ? requestedLocale
      : requestedLocale === null
        ? current.locale
        : detectLocale();
  const theme = params.get('theme');
  const amount = params.get('amount');
  return {
    ...current,
    amount: params.has('amount')
      ? amount && parseAmount(amount, locale) != null
        ? amount
        : defaults.amount
      : amountForLocale(current, locale),
    base: params.has('from')
      ? from
        ? migrateAsset(from) || defaults.base
        : defaults.base
      : current.base,
    targets:
      params.get('to') === ''
        ? []
        : to?.length
          ? [...new Set(to)]
          : current.targets,
    locale,
    theme:
      theme === 'light' || theme === 'dark' || theme === 'system'
        ? theme
        : current.theme,
  };
}

export function resolvePendingLegacyUrl(payload: RatesPayload) {
  const pending = pendingLegacyUrl || pendingLegacyStorage;
  pendingLegacyUrl = undefined;
  pendingLegacyStorage = undefined;
  if (!pending) return undefined;
  return {
    base: pending.from ? migrateAsset(pending.from, payload) : undefined,
    targets: pending.targets
      ? [
          ...new Set(
            pending.targets
              .map((value) => migrateAsset(value, payload))
              .filter((value): value is string => Boolean(value)),
          ),
        ]
      : undefined,
  };
}

export function urlHasInvalidSettings() {
  const params = new URLSearchParams(location.search);
  const from = params.get('from');
  const toRaw =
    params
      .get('to')
      ?.split(',')
      .map((value) => value.trim()) || [];
  const migrated = toRaw.map((value) => migrateAsset(value)).filter(Boolean);
  const locale = params.get('locale');
  const amount = params.get('amount');
  return (
    (params.has('from') && (!from || !migrateAsset(from))) ||
    (params.has('to') &&
      params.get('to') !== '' &&
      (!toRaw.length ||
        migrated.length !== toRaw.length ||
        new Set(migrated).size !== migrated.length)) ||
    (params.has('amount') &&
      (!amount ||
        parseAmount(amount, locale === 'en' ? 'en' : 'ru') == null)) ||
    (params.has('locale') && locale !== 'ru' && locale !== 'en')
  );
}

useSettings.subscribe((state, previous) => {
  // Editing an amount or theme on a shared link must not replace the saved list.
  const saved =
    state.targets === previous.targets && state.base === previous.base
      ? savedSettings()
      : {};
  // Persist only serializable user settings, not Zustand actions.
  const settings: SettingsState = {
    amount: state.amount,
    base: saved.base ?? state.base,
    targets: saved.targets ?? state.targets,
    locale: state.locale,
    theme: state.theme,
  };
  try {
    localStorage.setItem('fx-multi-state', JSON.stringify(settings));
  } catch {
    // Storage can be unavailable in private browsing.
  }
});
