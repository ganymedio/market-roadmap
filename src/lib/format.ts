export function pct(value: number | null | undefined, digits = 2): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(digits)}%`;
}

export function px(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  if (value >= 100) return value.toFixed(2);
  if (value >= 10) return value.toFixed(2);
  return value.toFixed(2);
}

export function compactVolume(value: number | null | undefined): string {
  if (value == null) return "—";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return String(Math.round(value));
}

export function statusLabel(status: string): string {
  switch (status) {
    case "retest_held":
      return "Retest held";
    case "waiting_retest":
      return "Waiting for retest";
    case "failed_break":
      return "Failed break";
    case "under_resistance":
      return "Under resistance";
    default:
      return "No level";
  }
}

export function rsLabel(value: string): string {
  switch (value) {
    case "both":
      return "Beat SPY and QQQ";
    case "qqq":
      return "Beat QQQ only";
    case "spy":
      return "Beat SPY only";
    default:
      return "Lagged both";
  }
}
