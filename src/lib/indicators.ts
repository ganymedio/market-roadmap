import type { Bar, RelativeStrength } from "./types";

export function emaSeries(values: number[], period: number): number[] {
  const k = 2 / (period + 1);
  const out: number[] = [];
  let ema = values[0] ?? 0;
  for (const value of values) {
    ema = value * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

export function pctChange(from: number, to: number): number {
  return ((to - from) / from) * 100;
}

export function mondayOf(date: string): string {
  const dt = new Date(`${date}T00:00:00Z`);
  const day = dt.getUTCDay();
  const offset = day === 0 ? 6 : day - 1;
  dt.setUTCDate(dt.getUTCDate() - offset);
  return dt.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const dt = new Date(`${date}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function closeOnOrBefore(bars: Bar[], date: string): Bar | null {
  for (let i = bars.length - 1; i >= 0; i -= 1) {
    if (bars[i].date <= date) return bars[i];
  }
  return null;
}

export function weekBase(bars: Bar[]): Bar | null {
  if (bars.length === 0) return null;
  const monday = mondayOf(bars[bars.length - 1].date);
  return closeOnOrBefore(bars, addDays(monday, -1));
}

export function monthBase(bars: Bar[]): Bar | null {
  if (bars.length === 0) return null;
  return closeOnOrBefore(bars, addDays(bars[bars.length - 1].date, -30));
}

export function relativeStrength(
  value: number | null,
  spy: number | null,
  qqq: number | null,
): RelativeStrength {
  if (value == null || spy == null || qqq == null) return "neither";
  const beatSpy = value > spy;
  const beatQqq = value > qqq;
  if (beatSpy && beatQqq) return "both";
  if (beatQqq) return "qqq";
  if (beatSpy) return "spy";
  return "neither";
}

export function weeklyBars(bars: Bar[]): Bar[] {
  const weeks = new Map<string, Bar>();
  for (const bar of bars) {
    const week = mondayOf(bar.date);
    const current = weeks.get(week);
    if (!current) {
      weeks.set(week, { ...bar, date: week });
      continue;
    }
    current.h = Math.max(current.h, bar.h);
    current.l = Math.min(current.l, bar.l);
    current.c = bar.c;
    current.v += bar.v;
  }
  return [...weeks.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function swingLowIndexes(bars: Bar[], wing: number, lookback: number): number[] {
  const start = Math.max(wing, bars.length - lookback);
  const indexes: number[] = [];
  for (let i = start; i < bars.length - wing; i += 1) {
    const low = bars[i].l;
    let pivot = true;
    for (let j = i - wing; j < i; j += 1) {
      if (!(low < bars[j].l)) pivot = false;
    }
    for (let j = i + 1; j <= i + wing; j += 1) {
      if (!(low < bars[j].l)) pivot = false;
    }
    if (pivot) indexes.push(i);
  }
  return indexes;
}

export function structuralLows(
  bars: Bar[],
  wing: number,
  lookback: number,
  appendLaterLows = false,
): { date: string; low: number }[] {
  const window = bars.slice(-lookback);
  const swings = swingLowIndexes(window, wing, lookback);
  const points = new Map<string, number>();
  for (const index of swings) {
    points.set(window[index].date, window[index].l);
  }
  if (appendLaterLows && swings.length > 0) {
    const lastSwing = swings[swings.length - 1];
    for (let i = lastSwing + 1; i < window.length; i += 1) {
      points.set(window[i].date, window[i].l);
    }
  }
  return [...points.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, low]) => ({ date, low }));
}

export function formingHigherLows(
  bars: Bar[],
  wing: number,
  lookback: number,
  recentBars: number,
  appendLaterLows = false,
): { pass: boolean; lows: { date: string; low: number }[] } {
  const window = bars.slice(-lookback);
  const swings = structuralLows(bars, wing, lookback, false);
  if (window.length < recentBars) {
    return { pass: false, lows: swings.slice(-3) };
  }

  if (appendLaterLows) {
    const recentWeekly = window.slice(-3).map((bar) => ({ date: bar.date, low: bar.l }));
    const swing = swings.at(-1);
    const rising =
      recentWeekly.length === 3 &&
      recentWeekly[0].low < recentWeekly[1].low &&
      recentWeekly[1].low < recentWeekly[2].low;
    const held =
      swing != null &&
      window[window.length - 1].c > recentWeekly[2].low &&
      recentWeekly.every((point) => point.low >= swing.low);
    return { pass: Boolean(rising && held), lows: recentWeekly };
  }

  const lows = swings.slice(-3);
  if (swings.length < 2) return { pass: false, lows };
  const latest = swings[swings.length - 1];
  const prior = swings[swings.length - 2];
  const recentCutoff = window[window.length - recentBars].date;
  const held =
    window[window.length - 1].c > latest.low &&
    window.filter((bar) => bar.date >= latest.date).every((bar) => bar.l >= latest.low);
  return {
    pass: latest.low > prior.low && held && latest.date >= recentCutoff,
    lows,
  };
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
