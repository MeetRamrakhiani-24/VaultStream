const UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

export function formatBytes(bytes: number): string {
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  const unit = UNITS[unitIndex] ?? "B";
  return `${value.toFixed(unitIndex === 0 ? 0 : 2)} ${unit}`;
}
