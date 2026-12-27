# Market Roadmap

A weekend scan for the 2027–2030 market roadmap: 20 themes, 96 stocks, and the sector ETFs.

Based on https://x.com/RealJGBanks/status/2137009421264003352

This is a watchlist, not a buy list. The app marks the setup and the level that would invalidate it.

## What it checks

1. Each sector ETF against SPY and QQQ, for the week and the prior 30 days.
2. Which sectors beat both benchmarks.
3. Stocks forming daily higher lows over 60 sessions and weekly higher lows over 16 weeks.
4. A close back above the daily 8-day average.
5. The 8-day average above the 21-day average.
6. Mark key resistance. The break and retest is watched during the week.

A name reaches the watchlist only when its sector ETF beat both SPY and QQQ that week, and the higher lows and the averages are in place.

## Run it

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The first scan pulls about 125 daily charts from Yahoo Finance and can take several seconds. Results are cached for 10 minutes. Refresh scan pulls them again.

Prices are daily bars. They are for the homework scan, not for order entry.
