export const SETTINGS_KEY = 'mizan.preview.settings.v1';
export const THEME_KEY = 'mizan.preview.theme.v1';
export type Theme = 'light' | 'dark';
export type Settings = { name: string; greeting: string; location: string; currency: string };

// A fixed list, not Intl.supportedValuesOf: Node and the browser disagree (SLE vs SLL), which broke hydration.
export const currencies =
  'AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HRK HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XDR XOF XPF XSU YER ZAR ZMW ZWG ZWL'.split(
    ' '
  );
export const defaultSettings: Settings = { name: '', greeting: '', location: '', currency: 'MYR' };

export function readSettings(raw: string | null): Settings {
  if (raw === null) return defaultSettings;
  const value: unknown = JSON.parse(raw);
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid settings');
  const { name, greeting, location, currency } = value as Partial<Settings>;
  if (
    typeof name !== 'string' ||
    typeof greeting !== 'string' ||
    typeof location !== 'string' ||
    typeof currency !== 'string' ||
    !/^[A-Z]{3}$/.test(currency)
  )
    throw new Error('Invalid settings');
  return { name, greeting, location, currency };
}
