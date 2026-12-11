import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Promotion } from '@/lib/types';

/**
 * Merge Tailwind classes with proper specificity
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Format price as Russian currency (355 ₽)
 */
export function formatPrice(price: number | string): string {
  const num = typeof price === 'string' ? parseFloat(price) : price;
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Normalize a Russian phone to +7XXXXXXXXXX for API calls.
 */
export function normalizePhone(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('8') && digits.length === 11) {
    digits = '7' + digits.slice(1);
  } else if (digits.length === 10) {
    digits = '7' + digits;
  }
  return digits ? `+${digits}` : '';
}

export function formatPromoPeriod(start: string | null, end: string | null): string {
  if (!start || !end) return '';
  const startDate = new Date(start).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const endDate = new Date(end).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  return `${startDate} — ${endDate}`;
}

export function formatPromoDiscount(promo: Promotion): string {
  if (promo.promotion_type === 'advert') return '';
  const value = Number.parseFloat(String(promo.discount_value)) || 0;
  if (promo.promotion_type === 'fixed') {
    return `−${formatPrice(value)}`;
  }
  return `−${value}%`;
}

export function applyPromoDiscount(total: number, promo: Promotion | null | undefined): number {
  if (!promo || promo.promotion_type === 'advert') return total;
  const value = Number.parseFloat(String(promo.discount_value)) || 0;
  if (promo.promotion_type === 'fixed') {
    return Math.max(0, Math.round((total - value) * 100) / 100);
  }
  return Math.max(0, Math.round(total * (1 - value / 100) * 100) / 100);
}

/**
 * Format phone number as +7 (999) 123-45-67
 */
export function formatPhone(phone: string): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('8')) {
    digits = '7' + digits.slice(1);
  }
  if (digits && !digits.startsWith('7')) {
    digits = '7' + digits;
  }
  digits = digits.slice(0, 11);
  const rest = digits.slice(1);

  if (digits.length === 0) return '';
  if (rest.length === 0) return '+7';
  if (rest.length <= 3) return `+7 (${rest}`;
  if (rest.length <= 6) return `+7 (${rest.slice(0, 3)}) ${rest.slice(3)}`;
  if (rest.length <= 8) return `+7 (${rest.slice(0, 3)}) ${rest.slice(3, 6)}-${rest.slice(6)}`;
  return `+7 (${rest.slice(0, 3)}) ${rest.slice(3, 6)}-${rest.slice(6, 8)}-${rest.slice(8, 10)}`;
}

/**
 * Create a phone mask handler for React inputs
 */
export function createPhoneMaskHandler(setValue: (value: string) => void) {
  return (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/\D/g, '');
    const formatted = formatPhone(rawValue);
    setValue(formatted);
  };
}

/**
 * Debounce a function
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  ms: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), ms);
  };
}

/**
 * Generate a random ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

/**
 * Check if date is valid
 */
export function isValidDate(dateString: string): boolean {
  const date = new Date(dateString);
  return !isNaN(date.getTime());
}
