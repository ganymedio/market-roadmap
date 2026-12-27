import type { Bar } from "./types";

type YahooChart = {
  chart?: {
    result?: Array<{
      meta?: { symbol?: string; longName?: string; shortName?: string };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string };
  };
};

export type YahooSeries = {
  ticker: string;
  name: string;
  bars: Bar[];
};

const YAHOO = "https://query1.finance.yahoo.com/v8/finance/chart";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchSeries(ticker: string): Promise<YahooSeries> {
  const url = `${YAHOO}/${encodeURIComponent(ticker)}?range=1y&interval=1d&includePrePost=false&events=div%2Csplit`;
  let lastError = "Yahoo request failed";

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) {
      lastError = `${ticker} HTTP ${response.status}`;
      await sleep(250 * (attempt + 1));
      continue;
    }
    const payload = (await response.json()) as YahooChart;
    const result = payload.chart?.result?.[0];
    const quote = result?.indicators?.quote?.[0];
    const stamps = result?.timestamp ?? [];
    if (!result || !quote || stamps.length === 0) {
      lastError = payload.chart?.error?.description ?? `${ticker} returned no bars`;
      await sleep(250 * (attempt + 1));
      continue;
    }

    const bars: Bar[] = [];
    for (let i = 0; i < stamps.length; i += 1) {
      const o = quote.open?.[i];
      const h = quote.high?.[i];
      const l = quote.low?.[i];
      const c = quote.close?.[i];
      const v = quote.volume?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      bars.push({
        date: new Date(stamps[i] * 1000).toISOString().slice(0, 10),
        o,
        h,
        l,
        c,
        v: v ?? 0,
      });
    }
    if (bars.length < 40) {
      throw new Error(`${ticker} has only ${bars.length} daily bars`);
    }
    return {
      ticker,
      name: result.meta?.longName || result.meta?.shortName || ticker,
      bars,
    };
  }

  throw new Error(lastError);
}

export async function fetchMany(
  tickers: string[],
  concurrency = 8,
): Promise<{ series: YahooSeries[]; errors: { ticker: string; error: string }[] }> {
  const series: YahooSeries[] = [];
  const errors: { ticker: string; error: string }[] = [];
  let index = 0;

  async function worker() {
    while (index < tickers.length) {
      const current = tickers[index];
      index += 1;
      try {
        series.push(await fetchSeries(current));
      } catch (error) {
        errors.push({
          ticker: current,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  series.sort((a, b) => a.ticker.localeCompare(b.ticker));
  return { series, errors };
}
