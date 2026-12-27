"use client";

import { useEffect, useMemo, useState } from "react";
import { compactVolume, pct, px, rsLabel, statusLabel } from "@/lib/format";
import type { EtfScan, ScanResult, StockScan } from "@/lib/types";
import { GROUP_LABEL, THEMES } from "@/lib/universe";

type ScanPayload = ScanResult & {
  errors?: { ticker: string; error: string }[];
  error?: string;
};

type Filter = "all" | "watch" | "near" | "leaders" | "failed";

function tone(value: number | null | undefined) {
  if (value == null) return "text-muted";
  if (value > 0) return "text-up";
  if (value < 0) return "text-down";
  return "text-ink";
}

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
        ok ? "bg-navy-soft text-navy" : "bg-[#f4f5f8] text-muted"
      }`}
    >
      <span aria-hidden>{ok ? "●" : "○"}</span>
      {label}
    </span>
  );
}

export function Dashboard() {
  const [scan, setScan] = useState<ScanPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [themeId, setThemeId] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  async function load(refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/scan${refresh ? "?refresh=1" : ""}`);
      const payload = (await response.json()) as ScanPayload;
      if (!response.ok || payload.error) {
        throw new Error(payload.error || "Scan failed");
      }
      setScan(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Scan failed");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/scan")
      .then(async (response) => {
        const payload = (await response.json()) as ScanPayload;
        if (!response.ok || payload.error) {
          throw new Error(payload.error || "Scan failed");
        }
        return payload;
      })
      .then((payload) => {
        if (!cancelled) setScan(payload);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Scan failed");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedStock = scan?.stocks.find((stock) => stock.ticker === selected) ?? null;
  const selectedEtf = scan?.etfs.find((etf) => etf.ticker === selected) ?? null;

  const stocks = useMemo(() => {
    if (!scan) return [];
    return scan.stocks.filter((stock) => {
      if (filter === "watch" && !stock.confirmed) return false;
      if (filter === "near" && !stock.near) return false;
      if (filter === "leaders" && !stock.leadingSector) return false;
      if (filter === "failed" && stock.status !== "failed_break") return false;
      if (themeId !== "all") {
        const theme = THEMES.find((item) => item.id === themeId);
        if (!theme?.stocks.includes(stock.ticker)) return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${stock.ticker} ${stock.name} ${stock.themes.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scan, filter, themeId, query]);

  return (
    <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-5 px-4 py-6 md:px-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="display text-2xl font-extrabold tracking-tight text-navy md:text-3xl">2027–2030</p>
          <h1 className="display text-4xl leading-none font-extrabold tracking-tight text-ink uppercase md:text-6xl">
            Market Roadmap
          </h1>
          <p className="mt-2 text-sm text-muted md:text-base">
            20 investment themes • 96 stocks • ETF benchmarks
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <p className="display text-xs font-bold tracking-[0.14em] text-muted uppercase">
            Weekend homework
          </p>
          <div className="text-sm text-muted">
            {scan ? (
              <>
                Session {scan.asOf}
                <span className="mx-2">·</span>
                Week {scan.weekLabel}
              </>
            ) : (
              "Loading the last session"
            )}
          </div>
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={loading}
            className="bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
          >
            {loading ? "Scanning…" : "Refresh scan"}
          </button>
        </div>
      </header>

      {loading && !scan ? (
        <section className="border border-line bg-paper px-5 py-10 text-center">
          <p className="display text-2xl font-bold">Pulling daily bars for the roadmap</p>
          <p className="mt-2 text-sm text-muted">
            Benchmarks, sector ETFs, and every stock on the list. This takes a few seconds.
          </p>
        </section>
      ) : null}

      {error ? (
        <section className="border border-[#e2c2bc] bg-[#fbf1ef] px-5 py-4 text-sm text-down">
          {error}
        </section>
      ) : null}

      {scan ? (
        <>
          {scan.thinSession ? (
            <p className="border border-[#d5def0] bg-navy-soft px-4 py-3 text-sm text-navy">
              The last SPY session traded {compactVolume(scan.benchmarks[0]?.volume)} shares, under
              60% of its 20-day average. Treat the week as thin.
            </p>
          ) : null}

          <section className="grid gap-3 md:grid-cols-4">
            {scan.benchmarks.map((item) => (
              <article key={item.ticker} className="bg-paper p-4">
                <div className="flex items-baseline justify-between">
                  <h2 className="display text-lg font-extrabold">{item.ticker}</h2>
                  <span className="num text-lg">{px(item.close)}</span>
                </div>
                <p className="mt-1 truncate text-xs text-muted">{item.name}</p>
                <div className="mt-3 flex justify-between text-sm">
                  <span>
                    Week <span className={`num ${tone(item.weekPct)}`}>{pct(item.weekPct)}</span>
                  </span>
                  <span>
                    Month <span className={`num ${tone(item.monthPct)}`}>{pct(item.monthPct)}</span>
                  </span>
                </div>
              </article>
            ))}
          </section>

          <section className="bg-navy-soft p-5">
            <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
              <div>
                <h2 className="display text-xl font-extrabold tracking-wide text-navy uppercase">Weekend homework</h2>
                <p className="text-sm text-muted">
                  Leading sectors this week: {scan.leaders.length ? scan.leaders.join(", ") : "none beat both SPY and QQQ"}.
                </p>
              </div>
              <p className="text-sm font-semibold text-navy">
                {scan.watchlist.length} confirmed · {scan.near.length} near · {scan.failed.length} failed breaks
              </p>
            </div>
            <ol className="mt-4 grid gap-3 md:grid-cols-2">
              {scan.rules.map((rule, index) => (
                <li key={rule} className="flex gap-3 text-sm leading-5">
                  <span className="display mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm font-semibold text-navy">Watchlist, not a buy list. Confirm the setup. Define the risk.</p>
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="overflow-hidden bg-paper">
              <div className="flex items-center justify-between bg-navy px-4 py-2 text-white">
                <h2 className="display text-sm font-bold tracking-wide uppercase">Sector ETFs vs SPY and QQQ</h2>
                <p className="text-xs text-white/80">Sorted by the week</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="bg-white text-xs tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-2 font-medium">ETF</th>
                      <th className="px-3 py-2 font-medium">Theme</th>
                      <th className="px-3 py-2 font-medium">Week</th>
                      <th className="px-3 py-2 font-medium">vs SPY</th>
                      <th className="px-3 py-2 font-medium">vs QQQ</th>
                      <th className="px-3 py-2 font-medium">Month</th>
                      <th className="px-3 py-2 font-medium">Week rank</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scan.etfs.map((etf) => (
                      <tr
                        key={etf.ticker}
                        className="cursor-pointer border-t border-line hover:bg-paper"
                        onClick={() => setSelected(etf.ticker)}
                      >
                        <td className="display px-4 py-2 text-sm font-bold text-navy">{etf.ticker}</td>
                        <td className="px-3 py-2 text-muted">{etf.themes.join(", ")}</td>
                        <td className={`num px-3 py-2 ${tone(etf.weekPct)}`}>{pct(etf.weekPct)}</td>
                        <td className={`num px-3 py-2 ${tone(etf.vsSpyWeek)}`}>{pct(etf.vsSpyWeek)}</td>
                        <td className={`num px-3 py-2 ${tone(etf.vsQqqWeek)}`}>{pct(etf.vsQqqWeek)}</td>
                        <td className={`num px-3 py-2 ${tone(etf.monthPct)}`}>{pct(etf.monthPct)}</td>
                        <td className="px-3 py-2 whitespace-nowrap">{rsLabel(etf.weekRs)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <WatchColumn
                title="Confirmed watchlist"
                empty="No stock has a held retest and every structure check."
                stocks={scan.stocks.filter((stock) => stock.confirmed)}
                onSelect={setSelected}
              />
              <WatchColumn
                title="Near, still missing a check"
                empty="Nothing is close to the full setup."
                stocks={scan.stocks.filter((stock) => stock.near).slice(0, 8)}
                onSelect={setSelected}
              />
            </div>
          </section>

          <section className="bg-paper">
            <div className="flex flex-col gap-3 bg-navy px-4 py-3 text-white md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="display text-sm font-bold tracking-wide uppercase">Stocks</h2>
                <p className="text-xs text-white/80">{stocks.length} names in this view</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["all", "All"],
                    ["watch", "Watchlist"],
                    ["near", "Near"],
                    ["leaders", "Leading sector"],
                    ["failed", "Failed break"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFilter(id)}
                    className={`px-3 py-1 text-sm font-semibold ${
                      filter === id ? "bg-white text-navy" : "bg-white/15 text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2 border-b border-line px-4 py-3 md:flex-row">
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search ticker, name, or theme"
                className="w-full border border-line bg-white px-3 py-2 text-sm md:max-w-xs"
              />
              <select
                value={themeId}
                onChange={(event) => setThemeId(event.target.value)}
                className="border border-line bg-white px-3 py-2 text-sm"
              >
                <option value="all">All themes</option>
                {(["ai", "power", "frontier", "health"] as const).map((group) => (
                  <optgroup key={group} label={GROUP_LABEL[group]}>
                    {THEMES.filter((theme) => theme.group === group).map((theme) => (
                      <option key={theme.id} value={theme.id}>
                        {theme.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-white text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-2 font-medium">Stock</th>
                    <th className="px-3 py-2 font-medium">Sector</th>
                    <th className="px-3 py-2 font-medium">Week</th>
                    <th className="px-3 py-2 font-medium">Close</th>
                    <th className="px-3 py-2 font-medium">Lows</th>
                    <th className="px-3 py-2 font-medium">8 / 21</th>
                    <th className="px-3 py-2 font-medium">Resistance</th>
                    <th className="px-3 py-2 font-medium">Setup</th>
                  </tr>
                </thead>
                <tbody>
                  {stocks.map((stock) => (
                    <tr
                      key={stock.ticker}
                      className="cursor-pointer border-t border-line hover:bg-paper"
                      onClick={() => setSelected(stock.ticker)}
                    >
                      <td className="px-4 py-2">
                        <div className="display font-extrabold">{stock.ticker}</div>
                        <div className="max-w-[180px] truncate text-xs text-muted">{stock.name}</div>
                      </td>
                      <td className="px-3 py-2 text-muted">
                        {stock.etfs.join(" / ")}
                        {stock.leadingSector ? (
                          <span className="ml-2 bg-navy-soft px-1.5 py-0.5 text-[11px] font-bold text-navy">
                            lead
                          </span>
                        ) : null}
                      </td>
                      <td className={`num px-3 py-2 ${tone(stock.weekPct)}`}>{pct(stock.weekPct)}</td>
                      <td className="num px-3 py-2">{px(stock.close)}</td>
                      <td className="px-3 py-2">
                        {stock.dailyHigherLows ? "D" : "·"} {stock.weeklyHigherLows ? "W" : "·"}
                      </td>
                      <td className="px-3 py-2">
                        {stock.aboveEma8 ? "above 8" : "below 8"}
                        {stock.ema8AboveEma21 ? " · 8>21" : " · 8<21"}
                      </td>
                      <td className="num px-3 py-2">{px(stock.resistance)}</td>
                      <td className="px-3 py-2">{statusLabel(stock.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {scan.errors && scan.errors.length > 0 ? (
            <p className="text-sm text-down">
              Missing quotes: {scan.errors.map((item) => item.ticker).join(", ")}
            </p>
          ) : null}
        </>
      ) : null}

      {selectedStock || selectedEtf ? (
        <Detail
          item={selectedStock ?? selectedEtf!}
          stock={selectedStock}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </div>
  );
}

function WatchColumn({
  title,
  empty,
  stocks,
  onSelect,
}: {
  title: string;
  empty: string;
  stocks: StockScan[];
  onSelect: (ticker: string) => void;
}) {
  return (
    <section className="bg-paper p-4">
      <h2 className="display bg-navy px-3 py-2 text-sm font-bold tracking-wide text-white uppercase">{title}</h2>
      {stocks.length === 0 ? <p className="mt-3 text-sm text-muted">{empty}</p> : null}
      <div className="mt-3 flex flex-col gap-3">
        {stocks.map((stock) => (
          <button
            key={stock.ticker}
            type="button"
            onClick={() => onSelect(stock.ticker)}
            className="border border-line bg-white px-3 py-3 text-left"
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="display text-base font-extrabold">{stock.ticker}</span>
              <span className={`num text-sm ${tone(stock.weekPct)}`}>{pct(stock.weekPct)}</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {stock.etfs.join(" / ")} · {stock.themes.join(", ")}
            </p>
            <p className="mt-2 text-sm">
              Resistance {px(stock.resistance)}
              {stock.sessionHigh20 != null ? ` · 20-day high ${px(stock.sessionHigh20)}` : ""}
              {stock.retestDate ? ` · retest ${stock.retestDate}` : ""}
              {` · close ${px(stock.close)}`}
            </p>
            <p className="mt-1 text-xs text-muted">{stock.risk}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

function Detail({
  item,
  stock,
  onClose,
}: {
  item: StockScan | EtfScan;
  stock: StockScan | null;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-20 flex justify-end bg-[#1c2534]/35" onClick={onClose}>
      <aside
        className="h-full w-full max-w-xl overflow-y-auto bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="display text-xs font-bold tracking-[0.14em] text-navy uppercase">{item.kind}</p>
            <h2 className="display text-3xl font-extrabold">
              {item.ticker} <span className="num text-2xl">{px(item.close)}</span>
            </h2>
            <p className="text-sm text-muted">{item.name}</p>
            <p className="mt-1 text-sm text-muted">
              {item.themes.join(", ") || "Benchmark"} · {item.etfs.join(" / ")}
            </p>
          </div>
          <button type="button" onClick={onClose} className="bg-navy px-3 py-1 text-sm font-bold text-white">
            Close
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="bg-paper p-3">
            Week <span className={`num ${tone(item.weekPct)}`}>{pct(item.weekPct)}</span>
          </div>
          <div className="bg-paper p-3">
            Month <span className={`num ${tone(item.monthPct)}`}>{pct(item.monthPct)}</span>
          </div>
          <div className="bg-paper p-3">
            8-day <span className="num">{px(item.ema8)}</span>
          </div>
          <div className="bg-paper p-3">
            21-day <span className="num">{px(item.ema21)}</span>
          </div>
        </div>

        {stock ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <Check ok={stock.dailyHigherLows} label="Daily higher lows" />
            <Check ok={stock.weeklyHigherLows} label="Weekly higher lows" />
            <Check ok={stock.aboveEma8} label="Above 8-day" />
            <Check ok={stock.reclaimedEma8} label="Reclaimed 8-day" />
            <Check ok={stock.ema8AboveEma21} label="8 above 21" />
            <Check ok={stock.status === "retest_held"} label="Break and retest" />
            <Check ok={stock.leadingSector} label="Leading sector" />
          </div>
        ) : null}

        <div className="mt-4 border border-line bg-paper p-3 text-sm">
          <p>
            Setup: <strong>{statusLabel(item.status)}</strong>
          </p>
          <p className="mt-1">
            Resistance {px(item.resistance)}
            {item.resistanceDate ? ` from ${item.resistanceDate}` : ""}
            {item.breakDate ? ` · broke ${item.breakDate}` : ""}
            {item.retestDate ? ` · retested ${item.retestDate}` : ""}
          </p>
          {item.sessionHigh20 != null ? (
            <p className="mt-1 text-muted">20-session high {px(item.sessionHigh20)}</p>
          ) : null}
          <p className="mt-1 text-muted">
            Daily lows, 60 sessions: {item.dailyLows.map((low) => `${low.date.slice(5)} ${px(low.low)}`).join(" → ")}
          </p>
          <p className="text-muted">
            Weekly lows, 16 weeks: {item.weeklyLows.map((week) => `${week.date.slice(5)} ${px(week.low)}`).join(" → ")}
          </p>
          {item.crossDate ? (
            <p className="text-muted">
              Last 8/21 cross {item.crossDate}
              {item.crossAge != null ? ` · ${item.crossAge} sessions ago` : ""}
            </p>
          ) : null}
          {stock ? <p className="mt-2">{stock.risk}</p> : null}
        </div>

        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-xs text-muted uppercase">
            <tr>
              <th className="py-1 font-medium">Date</th>
              <th className="py-1 font-medium">High</th>
              <th className="py-1 font-medium">Low</th>
              <th className="py-1 font-medium">Close</th>
            </tr>
          </thead>
          <tbody>
            {item.bars.map((bar) => (
              <tr key={bar.date} className="border-t border-line">
                <td className="num py-1">{bar.date}</td>
                <td className="num py-1">{px(bar.h)}</td>
                <td className="num py-1">{px(bar.l)}</td>
                <td className="num py-1">{px(bar.c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </aside>
    </div>
  );
}
