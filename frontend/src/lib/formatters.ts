export const SUPPORTED_CURRENCIES = [
  { code: 'USD', label: 'USD ($)' },
  { code: 'EUR', label: 'EUR (€)' },
  { code: 'GBP', label: 'GBP (£)' },
  { code: 'INR', label: 'INR (₹)' },
  { code: 'CAD', label: 'CAD (C$)' },
  { code: 'AUD', label: 'AUD (A$)' },
  { code: 'SGD', label: 'SGD (S$)' },
  { code: 'AED', label: 'AED' },
] as const;

export function formatMoney(amount: number, currency: string = 'USD'): string {
  const code = (currency || 'USD').toUpperCase();
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${code} ${Math.round(amount).toLocaleString('en-US')}`;
  }
}

export function formatSalaryRange(
  min?: number | null,
  max?: number | null,
  currency: string = 'USD',
  emptyLabel: string = 'Competitive'
): string {
  const hasMin = min !== null && min !== undefined && !Number.isNaN(Number(min));
  const hasMax = max !== null && max !== undefined && !Number.isNaN(Number(max));
  const code = (currency || 'USD').toUpperCase();

  if (hasMin && hasMax) {
    return `${formatMoney(Number(min), code)} - ${formatMoney(Number(max), code)}`;
  }
  if (hasMin) {
    return `From ${formatMoney(Number(min), code)}`;
  }
  if (hasMax) {
    return `Up to ${formatMoney(Number(max), code)}`;
  }
  return emptyLabel;
}

export function normalizeSkills(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch {
      return trimmed
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
}
