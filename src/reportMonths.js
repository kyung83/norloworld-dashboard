const longMonth = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export const validMonth = value => /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);

const workbookDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });

export function currentMonth() {
  return workbookDay.format(new Date()).slice(0, 7);
}

export function monthOffset(month, offset) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export function incidentMonthDates(month, reportingPeriod) {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
  const today = workbookDay.format(new Date());
  return { start: month + "-01", end: !reportingPeriod && month === today.slice(0, 7) ? today : last };
}

export function monthLabel(month) {
  return longMonth.format(new Date(month + "-01T00:00:00Z"));
}

export function reportRange(year, first, last) {
  const start = year + "-" + first, end = year + "-" + last;
  return validMonth(start) && validMonth(end) && start <= end ? { start, end } : null;
}
