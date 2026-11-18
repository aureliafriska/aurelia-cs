import {
  startOfWeek,
  endOfWeek,
  addDays,
  subWeeks,
  addWeeks,
  format,
  parseISO,
  isValid,
  isSameDay,
  isToday as checkIsToday,
} from 'date-fns';

export function getWeekDays(referenceDate: Date): Date[] {
  // Week starts on Monday (weekStartsOn: 1)
  const monday = startOfWeek(referenceDate, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function getWeekRangeLabel(referenceDate: Date): string {
  const start = startOfWeek(referenceDate, { weekStartsOn: 1 });
  const end = endOfWeek(referenceDate, { weekStartsOn: 1 });
  return `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`;
}

export function toInputDateTimeValue(isoString?: string | null): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (!isValid(d)) return '';
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

export function fromInputDateTimeValue(dateTimeLocal: string): string {
  if (!dateTimeLocal) return '';
  const d = new Date(dateTimeLocal);
  return d.toISOString();
}

export function formatDateTime(isoString?: string | null, timezone?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (!isValid(d)) return 'Invalid date';
    // Format nicely with time and optional timezone indication
    const formatted = format(d, 'EEE, MMM d, yyyy • HH:mm');
    return formatted;
  } catch {
    return '—';
  }
}

export function formatTimeOnly(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (!isValid(d)) return '';
    return format(d, 'HH:mm');
  } catch {
    return '';
  }
}

export function formatDateShort(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (!isValid(d)) return '';
    return format(d, 'MMM d');
  } catch {
    return '';
  }
}

export {
  subWeeks,
  addWeeks,
  isSameDay,
  checkIsToday,
  format,
  parseISO,
  isValid,
};
