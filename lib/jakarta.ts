const JAKARTA_ZONE = "Asia/Jakarta";

function dateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: JAKARTA_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

export function jakartaDate(date = new Date()): string {
  const p = dateParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

export function jakartaTime(date = new Date()): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

export function displayDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_ZONE,
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(Date.UTC(year, month - 1, day, 5)));
}
