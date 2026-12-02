export const SETTINGS_KEY = 'mizan.preview.settings.v1';
export const THEME_KEY = 'mizan.preview.theme.v1';
export type Theme = 'light' | 'dark';
export type Settings = { name: string; greeting: string; location: string; currency: string };

const originalCurrencies = 'AED AUD BHD BND CAD CHF CNY EGP EUR GBP HKD IDR INR JOD JPY KRW KWD MYR NZD OMR PHP PKR QAR SAR SGD THB TRY USD VND ZAR'.split(' ');
export const currencies = [...new Set([...originalCurrencies, ...(Intl.supportedValuesOf?.('currency') ?? [])])].sort();
export const defaultSettings: Settings = { name: '', greeting: '', location: '', currency: 'MYR' };

export function readSettings(raw: string | null): Settings {
  if (raw === null) return defaultSettings;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid settings');
  const { name, greeting, location, currency } = value as Partial<Settings>;
  if (typeof name !== 'string' || typeof greeting !== 'string' || typeof location !== 'string'
    || typeof currency !== 'string' || !/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid settings');
  return { name, greeting, location, currency };
}
