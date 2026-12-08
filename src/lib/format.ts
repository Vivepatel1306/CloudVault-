export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1000;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

export function formatDate(date: string): string {
  const parsed = date.length === 10 ? new Date(`${date}T12:00:00`) : new Date(date);
  return parsed.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
