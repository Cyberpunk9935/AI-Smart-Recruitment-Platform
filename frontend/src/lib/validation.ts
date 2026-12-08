export interface CountryCodeOption {
  iso: string;
  name: string;
  dialCode: string;
  minDigits: number;
  maxDigits: number;
  placeholder: string;
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { iso: 'IN', name: 'India', dialCode: '+91', minDigits: 10, maxDigits: 10, placeholder: '98765 43210' },
  { iso: 'US', name: 'United States', dialCode: '+1', minDigits: 10, maxDigits: 10, placeholder: '555 234 5678' },
  { iso: 'CA', name: 'Canada', dialCode: '+1', minDigits: 10, maxDigits: 10, placeholder: '416 555 0199' },
  { iso: 'GB', name: 'United Kingdom', dialCode: '+44', minDigits: 10, maxDigits: 11, placeholder: '7700 900123' },
  { iso: 'AU', name: 'Australia', dialCode: '+61', minDigits: 9, maxDigits: 9, placeholder: '412 345 678' },
  { iso: 'AE', name: 'United Arab Emirates', dialCode: '+971', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { iso: 'SG', name: 'Singapore', dialCode: '+65', minDigits: 8, maxDigits: 8, placeholder: '8123 4567' },
  { iso: 'DE', name: 'Germany', dialCode: '+49', minDigits: 10, maxDigits: 12, placeholder: '1512 3456789' },
  { iso: 'FR', name: 'France', dialCode: '+33', minDigits: 9, maxDigits: 9, placeholder: '6 12 34 56 78' },
  { iso: 'JP', name: 'Japan', dialCode: '+81', minDigits: 10, maxDigits: 10, placeholder: '90 1234 5678' },
  { iso: 'NL', name: 'Netherlands', dialCode: '+31', minDigits: 9, maxDigits: 9, placeholder: '6 12345678' },
  { iso: 'IE', name: 'Ireland', dialCode: '+353', minDigits: 9, maxDigits: 9, placeholder: '85 123 4567' },
  { iso: 'CH', name: 'Switzerland', dialCode: '+41', minDigits: 9, maxDigits: 9, placeholder: '79 123 45 67' },
  { iso: 'SE', name: 'Sweden', dialCode: '+46', minDigits: 9, maxDigits: 10, placeholder: '70 123 45 67' },
  { iso: 'IL', name: 'Israel', dialCode: '+972', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { iso: 'SA', name: 'Saudi Arabia', dialCode: '+966', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { iso: 'QA', name: 'Qatar', dialCode: '+974', minDigits: 8, maxDigits: 8, placeholder: '3312 3456' },
  { iso: 'BR', name: 'Brazil', dialCode: '+55', minDigits: 10, maxDigits: 11, placeholder: '11 91234 5678' },
  { iso: 'MX', name: 'Mexico', dialCode: '+52', minDigits: 10, maxDigits: 10, placeholder: '55 1234 5678' },
  { iso: 'ZA', name: 'South Africa', dialCode: '+27', minDigits: 9, maxDigits: 9, placeholder: '82 123 4567' },
  { iso: 'NZ', name: 'New Zealand', dialCode: '+64', minDigits: 8, maxDigits: 10, placeholder: '21 123 4567' },
  { iso: 'KR', name: 'South Korea', dialCode: '+82', minDigits: 9, maxDigits: 11, placeholder: '10 1234 5678' },
  { iso: 'ES', name: 'Spain', dialCode: '+34', minDigits: 9, maxDigits: 9, placeholder: '612 34 56 78' },
  { iso: 'IT', name: 'Italy', dialCode: '+39', minDigits: 9, maxDigits: 10, placeholder: '312 345 6789' },
  { iso: 'PL', name: 'Poland', dialCode: '+48', minDigits: 9, maxDigits: 9, placeholder: '512 345 678' },
  { iso: 'ID', name: 'Indonesia', dialCode: '+62', minDigits: 9, maxDigits: 12, placeholder: '812 3456 7890' },
  { iso: 'MY', name: 'Malaysia', dialCode: '+60', minDigits: 9, maxDigits: 10, placeholder: '12 345 6789' },
  { iso: 'PH', name: 'Philippines', dialCode: '+63', minDigits: 10, maxDigits: 10, placeholder: '917 123 4567' },
  { iso: 'NG', name: 'Nigeria', dialCode: '+234', minDigits: 10, maxDigits: 10, placeholder: '802 123 4567' },
  { iso: 'PK', name: 'Pakistan', dialCode: '+92', minDigits: 10, maxDigits: 10, placeholder: '300 1234567' },
  { iso: 'BD', name: 'Bangladesh', dialCode: '+880', minDigits: 10, maxDigits: 10, placeholder: '1712 345678' },
  { iso: 'LK', name: 'Sri Lanka', dialCode: '+94', minDigits: 9, maxDigits: 9, placeholder: '71 234 5678' },
  { iso: 'NP', name: 'Nepal', dialCode: '+977', minDigits: 10, maxDigits: 10, placeholder: '984 1234567' },
];

export const DEFAULT_COUNTRY_ISO = 'IN';

export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_LOCAL_MAX_LENGTH = 64;
export const PHONE_E164_MAX_DIGITS = 15;
export const PHONE_RAW_MAX_LENGTH = 20;

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

/**
 * Strips whitespace and enforces RFC 5321 maximum email length (254 chars).
 */
export function sanitizeEmailInput(rawEmail: string): string {
  return rawEmail.replace(/\s+/g, '').slice(0, EMAIL_MAX_LENGTH);
}

/**
 * Validates an email address and returns an error string if invalid, or undefined when valid.
 */
export function validateEmail(
  rawEmail: string,
  options: { required?: boolean } = { required: true }
): string | undefined {
  const email = rawEmail.trim();
  if (!email) {
    return options.required === false ? undefined : 'Email address is required.';
  }
  if (email.length > EMAIL_MAX_LENGTH) {
    return `Email address must not exceed ${EMAIL_MAX_LENGTH} characters.`;
  }
  if (email.includes('..') || email.startsWith('.') || email.includes('.@') || email.includes('@.')) {
    return 'Please enter a valid email address (e.g. name@company.com).';
  }
  const [localPart] = email.split('@');
  if (!localPart || localPart.length > EMAIL_LOCAL_MAX_LENGTH) {
    return `Username before @ must not exceed ${EMAIL_LOCAL_MAX_LENGTH} characters.`;
  }
  if (!STRICT_EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address (e.g. name@company.com).';
  }
  return undefined;
}

export function findCountryByIso(iso: string): CountryCodeOption {
  return COUNTRY_CODES.find((c) => c.iso === iso) || COUNTRY_CODES[0];
}

/**
 * Parses a stored phone string (e.g. "+91 9876543210", "08591037142", "+1 (555) 234-5678")
 * into { countryIso, nationalNumber }.
 */
export function parsePhoneWithCountry(
  rawPhone?: string | null,
  fallbackIso: string = DEFAULT_COUNTRY_ISO
): { countryIso: string; nationalNumber: string } {
  const raw = (rawPhone || '').trim();
  if (!raw) {
    return { countryIso: fallbackIso, nationalNumber: '' };
  }

  if (raw.startsWith('+')) {
    const sorted = [...COUNTRY_CODES].sort((a, b) => b.dialCode.length - a.dialCode.length);
    const compact = raw.replace(/[\s()-]/g, '');
    for (const country of sorted) {
      if (compact.startsWith(country.dialCode)) {
        const rest = raw.slice(raw.indexOf(country.dialCode) + country.dialCode.length).trim();
        return { countryIso: country.iso, nationalNumber: rest };
      }
    }
  }

  return { countryIso: fallbackIso, nationalNumber: raw };
}

/**
 * Computes safe HTML maxLength for the local phone field based on the country's digit rule.
 */
export function getPhoneInputMaxLength(countryIso: string): number {
  const country = findCountryByIso(countryIso);
  const dialDigits = country.dialCode.replace(/[^\d]/g, '').length;
  const maxNationalByE164 = Math.max(country.maxDigits, PHONE_E164_MAX_DIGITS - dialDigits);
  const cappedDigits = Math.min(country.maxDigits, maxNationalByE164);
  // Allow optional domestic trunk '0' plus light formatting spaces/hyphens
  return cappedDigits + 4;
}

/**
 * Strips non-phone characters and caps digits according to the chosen country's E.164 rules.
 */
export function sanitizePhoneInput(rawValue: string, countryIso: string): string {
  const country = findCountryByIso(countryIso);
  const dialDigits = country.dialCode.replace(/[^\d]/g, '').length;
  const maxNational = Math.min(country.maxDigits, PHONE_E164_MAX_DIGITS - dialDigits);

  const cleaned = rawValue.replace(/[^\d\s()-]/g, '');
  const rawDigits = cleaned.replace(/[^\d]/g, '');
  const maxAllowedDigits = rawDigits.startsWith('0') ? maxNational + 1 : maxNational;

  let digitCount = 0;
  let result = '';
  for (const ch of cleaned) {
    if (/\d/.test(ch)) {
      if (digitCount >= maxAllowedDigits) continue;
      digitCount++;
      result += ch;
    } else if (result.length > 0 && result.length < maxAllowedDigits + 4) {
      result += ch;
    }
  }
  return result;
}

/**
 * Strips disallowed chars for standalone full-phone inputs (E.164 max 15 digits, 20 raw chars).
 */
export function sanitizeInternationalPhone(rawValue: string): string {
  const cleaned = rawValue.replace(/[^+\d\s()-]/g, '');
  let digitCount = 0;
  let result = '';
  for (let i = 0; i < cleaned.length && result.length < PHONE_RAW_MAX_LENGTH; i++) {
    const ch = cleaned[i];
    if (ch === '+') {
      if (i === 0 && !result.includes('+')) result += '+';
    } else if (/\d/.test(ch)) {
      if (digitCount >= PHONE_E164_MAX_DIGITS) continue;
      digitCount++;
      result += ch;
    } else if (result.length > 0) {
      result += ch;
    }
  }
  return result;
}

/**
 * Strips formatting and normalizes trunk leading zero for validation & E.164 storage.
 */
export function normalizeNationalDigits(nationalNumber: string): string {
  const digitsOnly = nationalNumber.replace(/[^\d]/g, '');
  // Strip single domestic trunk '0' when user enters 11 digits starting with 0 (e.g., 08591037142 -> 8591037142)
  if (digitsOnly.length > 10 && digitsOnly.startsWith('0')) {
    return digitsOnly.slice(1);
  }
  return digitsOnly;
}

/**
 * Validates the local phone number against the chosen country dial code rules.
 */
export function validatePhoneNumber(
  nationalNumber: string,
  countryIso: string,
  options: { required?: boolean } = { required: false }
): string | undefined {
  const trimmed = nationalNumber.trim();
  if (!trimmed) {
    return options.required ? 'Phone number is required.' : undefined;
  }

  if (/[^+\d\s().-]/.test(trimmed)) {
    return 'Phone number may only contain digits, spaces, hyphens, or parentheses.';
  }

  if (trimmed.startsWith('+')) {
    return 'Select the country code from the dropdown instead of typing "+" in the phone field.';
  }

  const country = findCountryByIso(countryIso);
  const digits = normalizeNationalDigits(trimmed);

  if (!digits) {
    return 'Please enter a valid phone number.';
  }

  if (digits.length < country.minDigits || digits.length > country.maxDigits) {
    if (country.minDigits === country.maxDigits) {
      return `Enter a valid ${country.minDigits}-digit phone number for ${country.name} (${country.dialCode}).`;
    }
    return `Enter a valid ${country.minDigits}–${country.maxDigits} digit phone number for ${country.name} (${country.dialCode}).`;
  }

  // Reject trivially repeated sequences like 0000000000 or 1111111111
  if (/^(\d)\1+$/.test(digits)) {
    return 'Please enter a valid, real phone number.';
  }

  return undefined;
}

/**
 * Formats selected country dial code and local digits into a normalized international string.
 */
export function formatFullPhone(countryIso: string, nationalNumber: string): string {
  const trimmed = nationalNumber.trim();
  if (!trimmed) return '';
  const country = findCountryByIso(countryIso);
  const digits = normalizeNationalDigits(trimmed);
  if (!digits) return '';
  return `${country.dialCode} ${digits}`;
}
