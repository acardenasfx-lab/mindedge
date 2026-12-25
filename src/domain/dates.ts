/**
 * Local-timezone calendar date helpers (YYYY-MM-DD).
 * Prevents UTC midnight rollover bugs for traders outside UTC+0.
 */
export function toLocalDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayStr(): string {
  return toLocalDateStr(new Date());
}

/**
 * Resolves the local calendar date of a stored record, supporting legacy
 * records that only stored an ISO `timestamp`.
 */
export function recordLocalDate(record: { timestamp: string; localDate?: string }): string {
  if (record.localDate && /^\d{4}-\d{2}-\d{2}$/.test(record.localDate)) {
    return record.localDate;
  }
  const parsed = new Date(record.timestamp);
  if (Number.isNaN(parsed.getTime())) {
    return record.timestamp.slice(0, 10);
  }
  return toLocalDateStr(parsed);
}

export function isRecordFromToday(record: { timestamp: string; localDate?: string }, refDate: string = todayStr()): boolean {
  return recordLocalDate(record) === refDate;
}

export function isWithinLastDays(
  record: { timestamp?: string; date?: string; localDate?: string },
  days: number,
  now: Date = new Date(),
): boolean {
  const cutoff = new Date(now);
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - (days - 1));
  const cutoffStr = toLocalDateStr(cutoff);

  if (record.date) return record.date >= cutoffStr;
  if (record.timestamp) return recordLocalDate({ timestamp: record.timestamp, localDate: record.localDate }) >= cutoffStr;
  return false;
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
