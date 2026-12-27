import {
  average,
  emaSeries,
  monthBase,
  pctChange,
  relativeStrength,
  formingHigherLows,
  weekBase,
  weeklyBars,
} from "./indicators";
import type { Bar, EtfScan, QuoteScan, ScanResult, StockScan } from "./types";
import {
  BENCHMARKS,
  etfTickers,
  stockTickers,
  themesForEtf,
  themesForStock,
} from "./universe";
import { fetchMany, type YahooSeries } from "./yahoo";

const RULES = [
  "Compare each ETF against SPY and QQQ.",
  "Identify the sectors showing relative strength.",
  "Find stocks forming daily and weekly higher lows.",
  "Watch for a reclaim of the daily 8 EMA.",
  "Look for a daily 8/21 EMA bullish cross.",
  "Mark key resistance; wait for a break and retest.",
];

function crossInfo(ema8: number[], ema21: number[], bars: Bar[]) {
  let crossDate: string | null = null;
  let crossAge: number | null = null;
  for (let i = 1; i < ema8.length; i += 1) {
    if (ema8[i - 1] <= ema21[i - 1] && ema8[i] > ema21[i]) {
      crossDate = bars[i].date;
      crossAge = ema8.length - 1 - i;
    }
  }
  return { crossDate, crossAge };
}

function reclaimed(bars: Bar[], ema8: number[]): boolean {
  const last = bars.length - 1;
  if (bars[last].c <= ema8[last]) return false;
  const start = Math.max(0, last - 5);
  for (let i = start; i < last; i += 1) {
    if (bars[i].c <= ema8[i]) return true;
  }
  return false;
}

function markResistance(bars: Bar[]): {
  resistance: number | null;
  resistanceDate: string | null;
} {
  if (bars.length < 24) {
    return { resistance: null, resistanceDate: null };
  }

  const window = bars.slice(-20, -3);
  let resistanceBar = window[0];
  for (const bar of window) {
    if (bar.h >= resistanceBar.h) resistanceBar = bar;
  }
  return { resistance: resistanceBar.h, resistanceDate: resistanceBar.date };
}

function scanQuote(
  series: YahooSeries,
  kind: QuoteScan["kind"],
): QuoteScan {
  const bars = series.bars;
  const closes = bars.map((bar) => bar.c);
  const ema8 = emaSeries(closes, 8);
  const ema21 = emaSeries(closes, 21);
  const last = bars[bars.length - 1];
  const week = weekBase(bars);
  const month = monthBase(bars);
  const priorVolumes = bars.slice(-21, -1).map((bar) => bar.v);
  const avgVolume20 = average(priorVolumes);
  const dailySetup = formingHigherLows(bars, 2, 60, 15);
  const weeklySetup = formingHigherLows(weeklyBars(bars), 1, 16, 4, true);
  const { crossDate, crossAge } = crossInfo(ema8, ema21, bars);
  const setup = markResistance(bars);
  const themes =
    kind === "stock"
      ? themesForStock(series.ticker)
      : kind === "etf"
        ? themesForEtf(series.ticker)
        : [];

  return {
    ticker: series.ticker,
    name: series.name,
    kind,
    themes: themes.map((theme) => theme.name),
    etfs: [...new Set(themes.flatMap((theme) => theme.etfs))],
    lastDate: last.date,
    close: last.c,
    weekPct: week ? pctChange(week.c, last.c) : null,
    monthPct: month ? pctChange(month.c, last.c) : null,
    weekBaseDate: week?.date ?? null,
    monthBaseDate: month?.date ?? null,
    volume: last.v,
    avgVolume20,
    thinVolume: avgVolume20 != null && avgVolume20 > 0 ? last.v < avgVolume20 * 0.6 : false,
    ema8: ema8[ema8.length - 1],
    ema21: ema21[ema21.length - 1],
    aboveEma8: last.c > ema8[ema8.length - 1],
    reclaimedEma8: reclaimed(bars, ema8),
    ema8AboveEma21: ema8[ema8.length - 1] > ema21[ema21.length - 1],
    crossDate,
    crossAge,
    dailyHigherLows: dailySetup.pass,
    weeklyHigherLows: weeklySetup.pass,
    dailyLows: dailySetup.lows,
    weeklyLows: weeklySetup.lows,
    bars: bars.slice(-16),
    ...setup,
  };
}

function riskLine(stock: QuoteScan): string {
  if (stock.resistance != null) {
    return `Key resistance ${stock.resistance.toFixed(2)}. Watch for a break and retest during the week.`;
  }
  return "No resistance level marked yet.";
}

export async function runScan(): Promise<ScanResult & { errors: { ticker: string; error: string }[] }> {
  const tickers = [...BENCHMARKS, ...etfTickers(), ...stockTickers()];
  const { series, errors } = await fetchMany(tickers);
  const byTicker = new Map(series.map((item) => [item.ticker, item]));

  const missingCore = BENCHMARKS.filter((ticker) => !byTicker.has(ticker));
  if (missingCore.length > 0) {
    throw new Error(`Missing benchmark data: ${missingCore.join(", ")}`);
  }

  const benchmarks = BENCHMARKS.map((ticker) => scanQuote(byTicker.get(ticker)!, "benchmark"));
  const spy = benchmarks.find((item) => item.ticker === "SPY")!;
  const qqq = benchmarks.find((item) => item.ticker === "QQQ")!;

  const etfs: EtfScan[] = etfTickers()
    .filter((ticker) => byTicker.has(ticker))
    .map((ticker) => {
      const quote = scanQuote(byTicker.get(ticker)!, "etf");
      return {
        ...quote,
        vsSpyWeek: quote.weekPct != null && spy.weekPct != null ? quote.weekPct - spy.weekPct : null,
        vsQqqWeek: quote.weekPct != null && qqq.weekPct != null ? quote.weekPct - qqq.weekPct : null,
        vsSpyMonth:
          quote.monthPct != null && spy.monthPct != null ? quote.monthPct - spy.monthPct : null,
        vsQqqMonth:
          quote.monthPct != null && qqq.monthPct != null ? quote.monthPct - qqq.monthPct : null,
        weekRs: relativeStrength(quote.weekPct, spy.weekPct, qqq.weekPct),
        monthRs: relativeStrength(quote.monthPct, spy.monthPct, qqq.monthPct),
      };
    })
    .sort((a, b) => (b.weekPct ?? -999) - (a.weekPct ?? -999));

  const leadingEtfs = new Set(etfs.filter((etf) => etf.weekRs === "both").map((etf) => etf.ticker));

  const stocks: StockScan[] = stockTickers()
    .filter((ticker) => byTicker.has(ticker))
    .map((ticker) => {
      const quote = scanQuote(byTicker.get(ticker)!, "stock");
      const leadingSector = quote.etfs.some((etf) => leadingEtfs.has(etf));
      const checklist = {
        leadingSector,
        dailyHigherLows: quote.dailyHigherLows,
        weeklyHigherLows: quote.weeklyHigherLows,
        ema8: quote.aboveEma8,
        cross: quote.ema8AboveEma21,
      };
      const confirmed = Object.values(checklist).every(Boolean);
      const priceChecks = [
        checklist.dailyHigherLows,
        checklist.weeklyHigherLows,
        checklist.ema8,
        checklist.cross,
      ];
      const passed = priceChecks.filter(Boolean).length;
      const near = !confirmed && leadingSector && passed >= 3;
      return {
        ...quote,
        leadingSector,
        checklist,
        confirmed,
        near,
        risk: riskLine(quote),
      };
    })
    .sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || (b.weekPct ?? -999) - (a.weekPct ?? -999));

  const asOf = spy.lastDate;
  const weekStart = weekBase(byTicker.get("SPY")!.bars);
  const monthStart = monthBase(byTicker.get("SPY")!.bars);
  const spyBars = byTicker.get("SPY")!.bars;
  const monday = spyBars[spyBars.length - 1].date;
  const sessionCount = spyBars.filter((bar) => bar.date > (weekStart?.date ?? "") && bar.date <= monday).length;

  return {
    asOf,
    fetchedAt: new Date().toISOString(),
    weekLabel: weekStart ? `${weekStart.date} to ${asOf}` : asOf,
    monthLabel: monthStart ? `${monthStart.date} to ${asOf}` : asOf,
    sessionCount,
    thinSession: spy.thinVolume,
    rules: RULES,
    benchmarks,
    etfs,
    stocks,
    leaders: etfs.filter((etf) => etf.weekRs === "both").map((etf) => etf.ticker),
    watchlist: stocks.filter((stock) => stock.confirmed).map((stock) => stock.ticker),
    near: stocks.filter((stock) => stock.near).map((stock) => stock.ticker),
    errors,
  };
}
