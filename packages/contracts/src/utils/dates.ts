export function ageFromBirthDate(
  value: string,
  today = new Date()
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (
    birth.getUTCFullYear() !== year ||
    birth.getUTCMonth() !== month - 1 ||
    birth.getUTCDate() !== day
  )
    return null;
  const age =
    today.getFullYear() -
    year -
    (today.getMonth() + 1 < month ||
    (today.getMonth() + 1 === month && today.getDate() < day)
      ? 1
      : 0);
  return age >= 0 && age <= 120 ? age : null;
}

export function parseDisplayDate(value: string): string | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() + 1 !== Number(month) ||
    date.getUTCDate() !== Number(day)
  )
    return null;
  return `${year}-${month}-${day}`;
}

export function formatDisplayDate(
  value: Date | string,
  timeZone?: string
): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return `${value.slice(8, 10)}-${value.slice(5, 7)}-${value.slice(0, 4)}`;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  if (timeZone) {
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone,
    })
      .format(date)
      .replaceAll("/", "-");
  }
  return `${String(date.getDate()).padStart(2, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${date.getFullYear()}`;
}

export function formatDisplayDateTime(
  value: Date | string,
  timeZone?: string
): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${formatDisplayDate(date, timeZone)} ${new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", timeZone }).format(date)}`;
}

export function createZonedDateFormatter(
  locale: string,
  options: Omit<Intl.DateTimeFormatOptions, "timeZone">
) {
  const formatters = new Map<string, Intl.DateTimeFormat>();
  return (timeZone?: string) => {
    if (timeZone === undefined) return new Intl.DateTimeFormat(locale, options);
    let formatter = formatters.get(timeZone);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone });
      if (formatters.size === 32) formatters.clear();
      formatters.set(timeZone, formatter);
    }
    return formatter;
  };
}

const dateKeyFormatter = createZonedDateFormatter("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Calendar date (YYYY-MM-DD) of an instant in a timezone, not the device's. */
export function localDateKey(value: Date | string, timeZone?: string): string {
  return dateKeyFormatter(timeZone).format(
    value instanceof Date ? value : new Date(value)
  );
}

/** Tomorrow's calendar date in the practice timezone, independent of device time. */
export function nextLocalDate(timeZone?: string, now = new Date()): string {
  const today = parseDisplayDate(formatDisplayDate(now, timeZone))!;
  return new Date(Date.parse(`${today}T00:00:00Z`) + 86400000)
    .toISOString()
    .slice(0, 10);
}
