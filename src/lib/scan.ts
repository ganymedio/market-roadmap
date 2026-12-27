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
import type {
  Bar,
  EtfScan,
  QuoteScan,
  ScanResult,
  SetupStatus,
  StockScan,
} from "./types";
import {
  BENCHMARKS,
  etfTickers,
  stockTickers,
  themesForEtf,
  themesForStock,
} from "./universe";
import { fetchMany, type YahooSeries } from "./yahoo";

const RULES = [
  "Week is the latest close versus the last close before this trading week. Month is the latest close versus the close on or before 30 calendar days earlier.",
  "A sector ETF leads when its week beats both SPY and QQQ.",
  "Daily higher lows look back 60 sessions. A swing low is a session low below the two sessions on each side. The latest swing low must be above the swing low before it, still holding, and no older than 15 sessions.",
  "Weekly higher lows look back 16 weeks to find the swing low. A weekly swing low is a week low below the week on each side. The last three weekly lows must rise, stay above that swing low, and the latest weekly low must still hold.",
  "The 8-day average is reclaimed when the close is back above it after a close at or below it in the prior five sessions.",
  "A bullish cross is the 8-day average moving above the 21-day average. A cross in the last 10 sessions is marked recent.",
  "Key resistance is the highest high from 20 sessions ago through 3 sessions ago. A break needs a close above that high. A retest needs a later session whose low comes back within 1.2% of the high and whose close stays above it.",
  "The confirmed watchlist requires daily and weekly higher lows, a close above the 8-day average, the 8-day average above the 21-day average, and a held retest. This is a watchlist, not a buy list.",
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

function breakRetest(bars: Bar[]): {
  resistance: number | null;
  resistanceDate: string | null;
  sessionHigh20: number | null;
  status: SetupStatus;
  breakDate: string | null;
  retestDate: string | null;
  retestLow: number | null;
} {
  if (bars.length < 24) {
    return {
      resistance: null,
      resistanceDate: null,
      sessionHigh20: null,
      status: "no_level",
      breakDate: null,
      retestDate: null,
      retestLow: null,
    };
  }

  const window = bars.slice(-20, -3);
  let resistanceBar = window[0];
  for (const bar of window) {
    if (bar.h >= resistanceBar.h) resistanceBar = bar;
  }
  const resistance = resistanceBar.h;
  const resistanceIndex = bars.findIndex(
    (bar) => bar.date === resistanceBar.date && bar.h === resistanceBar.h,
  );
  const sessionHigh20 = Math.max(...bars.slice(-20).map((bar) => bar.h));
  const last = bars[bars.length - 1];

  let breakIndex: number | null = null;
  for (let i = resistanceIndex + 1; i < bars.length; i += 1) {
    if (bars[i].c > resistance) {
      breakIndex = i;
      break;
    }
  }

  if (breakIndex == null) {
    return {
      resistance,
      resistanceDate: resistanceBar.date,
      sessionHigh20,
      status: "under_resistance",
      breakDate: null,
      retestDate: null,
      retestLow: null,
    };
  }

  const lost = bars.slice(breakIndex + 1).some((bar) => bar.c <= resistance) || last.c <= resistance;
  if (lost) {
    return {
      resistance,
      resistanceDate: resistanceBar.date,
      sessionHigh20,
      status: "failed_break",
      breakDate: bars[breakIndex].date,
      retestDate: null,
      retestLow: null,
    };
  }

  let retestDate: string | null = null;
  let retestLow: number | null = null;
  for (let i = breakIndex + 1; i < bars.length; i += 1) {
    if (bars[i].l <= resistance * 1.012 && bars[i].c > resistance) {
      retestDate = bars[i].date;
      retestLow = bars[i].l;
    }
  }

  return {
    resistance,
    resistanceDate: resistanceBar.date,
    sessionHigh20,
    status: retestDate ? "retest_held" : "waiting_retest",
    breakDate: bars[breakIndex].date,
    retestDate,
    retestLow,
  };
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
  const setup = breakRetest(bars);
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
  if (stock.status === "retest_held" && stock.resistance != null) {
    const floor = stock.retestLow ?? stock.resistance;
    return `Setup fails on a close back below ${stock.resistance.toFixed(2)}. Retest low was ${floor.toFixed(2)}.`;
  }
  if (stock.status === "waiting_retest" && stock.resistance != null) {
    return `Broken, not confirmed. Wait for a pullback that holds ${stock.resistance.toFixed(2)}.`;
  }
  if (stock.status === "failed_break" && stock.resistance != null) {
    return `Break failed. Price closed back through ${stock.resistance.toFixed(2)}.`;
  }
  if (stock.resistance != null) {
    return `Still under ${stock.resistance.toFixed(2)}. No break, no trade.`;
  }
  return "No resistance level yet.";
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
        dailyHigherLows: quote.dailyHigherLows,
        weeklyHigherLows: quote.weeklyHigherLows,
        ema8: quote.aboveEma8,
        cross: quote.ema8AboveEma21,
        retest: quote.status === "retest_held",
      };
      const confirmed = Object.values(checklist).every(Boolean);
      const passed = Object.values(checklist).filter(Boolean).length;
      const closeToResistance =
        quote.resistance != null && quote.close >= quote.resistance * 0.97;
      const near =
        !confirmed &&
        quote.aboveEma8 &&
        quote.ema8AboveEma21 &&
        quote.dailyHigherLows &&
        (quote.status === "retest_held" ||
          quote.status === "waiting_retest" ||
          (quote.weeklyHigherLows && closeToResistance)) &&
        passed >= 3;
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
    failed: stocks.filter((stock) => stock.status === "failed_break").map((stock) => stock.ticker),
    errors,
  };
}
