export function getMonthKey(dateInput = new Date()) {
  const d = new Date(dateInput);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getMonthDateRange(monthKey) {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0, 23, 59, 59, 999));
  return { start, end };
}

export function resolveDateRange({ period, startDate, endDate }) {
  const now = new Date();
  if (startDate || endDate) {
    const start = startDate
      ? new Date(`${String(startDate).slice(0, 10)}T00:00:00.000Z`)
      : new Date(Date.UTC(2000, 0, 1));
    const end = endDate
      ? new Date(`${String(endDate).slice(0, 10)}T23:59:59.999Z`)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
    return { start, end };
  }

  switch (period) {
    case 'weekly': {
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
      const start = new Date(end);
      start.setUTCDate(start.getUTCDate() - 6);
      start.setUTCHours(0, 0, 0, 0);
      return { start, end };
    }
    case 'yearly': {
      const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(now.getUTCFullYear(), 11, 31, 23, 59, 59, 999));
      return { start, end };
    }
    case 'all': {
      return {
        start: new Date(Date.UTC(2000, 0, 1, 0, 0, 0, 0)),
        end: new Date(Date.UTC(now.getUTCFullYear() + 1, 11, 31, 23, 59, 59, 999)),
      };
    }
    case 'monthly':
    default: {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
      return { start, end };
    }
  }
}

export function daysBetweenInclusive(start, end) {
  const msPerDay = 86400000;
  const s = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const e = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  return Math.max(1, Math.floor((e - s) / msPerDay) + 1);
}
