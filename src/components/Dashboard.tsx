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

const HOMEWORK = [
  "Compare each ETF against SPY and QQQ.",
  "Identify the sectors showing relative strength.",
  "Find stocks forming daily and weekly higher lows.",
  "Watch for a reclaim of the daily 8 EMA.",
  "Look for a daily 8/21 EMA bullish cross.",
  "Mark key resistance; wait for a break and retest.",
];

const CHECKS: { key: keyof StockScan["checklist"]; label: string }[] = [
  { key: "leadingSector", label: "Leading sector" },
  { key: "dailyHigherLows", label: "Daily higher lows" },
  { key: "weeklyHigherLows", label: "Weekly higher lows" },
  { key: "ema8", label: "Above 8 EMA" },
  { key: "cross", label: "8 above 21" },
  { key: "retest", label: "Retest held" },
];

function tone(value: number | null | undefined) {
  if (value == null) return "text-muted";
  if (value > 0) return "text-up";
  if (value < 0) return "text-down";
  return "text-ink";
}

function missingChecks(stock: StockScan) {
  return CHECKS.filter((check) => !stock.checklist[check.key]).map((check) => check.label);
}

function CheckPills({ stock }: { stock: StockScan }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CHECKS.map((check) => {
        const ok = stock.checklist[check.key];
        return (
          <span
            key={check.key}
            className={`px-2 py-0.5 text-xs font-semibold ${
              ok ? "bg-navy-soft text-navy" : "bg-[#f4f5f8] text-muted"
            }`}
          >
            {check.label}
          </span>
        );
      })}
    </div>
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

  const watchlist = scan?.stocks.filter((stock) => stock.confirmed) ?? [];
  const near = scan?.stocks.filter((stock) => stock.near) ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-5 px-4 py-6 md:px-6">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="display text-xl font-extrabold tracking-tight text-navy">2027–2030</p>
          <h1 className="display text-3xl leading-none font-extrabold tracking-tight text-ink uppercase md:text-4xl">
            Market Roadmap
          </h1>
          <p className="mt-2 text-sm text-muted">20 investment themes • 96 stocks • ETF benchmarks</p>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          <p className="text-sm text-muted">
            {scan ? `Session ${scan.asOf}` : "Loading the last session"}
          </p>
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
          <p className="mt-2 text-sm text-muted">This takes a few seconds.</p>
        </section>
      ) : null}

      {error ? (
        <section className="border border-[#e2c2bc] bg-[#fbf1ef] px-5 py-4 text-sm text-down">{error}</section>
      ) : null}

      {scan ? (
        <>
          {scan.thinSession ? (
            <p className="border border-[#d5def0] bg-navy-soft px-4 py-3 text-sm text-navy">
              Last SPY session traded {compactVolume(scan.benchmarks[0]?.volume)} shares, under 60% of
              its 20-day average. Treat the week as thin.
            </p>
          ) : null}

          <section className="bg-navy-soft p-5">
            <h2 className="display text-lg font-extrabold tracking-wide text-navy uppercase">
              Weekend homework
            </h2>
            <ol className="mt-3 grid gap-2 md:grid-flow-col md:grid-cols-2 md:grid-rows-3">
              {HOMEWORK.map((rule, index) => (
                <li key={rule} className="flex items-center gap-3 text-sm">
                  <span className="display flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm font-semibold text-navy">
              Watchlist, not a buy list. Confirm the setup. Define the risk.
            </p>
          </section>

          <section className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {scan.benchmarks.map((item) => (
              <article key={item.ticker} className="bg-paper px-3 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="display text-sm font-extrabold">{item.ticker}</h2>
                  <span className="num text-sm">{px(item.close)}</span>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Week <span className={`num ${tone(item.weekPct)}`}>{pct(item.weekPct)}</span>
                </p>
                <p className="text-xs text-muted">
                  Month <span className={`num ${tone(item.monthPct)}`}>{pct(item.monthPct)}</span>
                </p>
              </article>
            ))}
          </section>

          <section>
            <div className="bg-navy px-4 py-2 text-white">
              <h2 className="display text-sm font-bold tracking-wide uppercase">Watchlist</h2>
            </div>
            <div className="border border-t-0 border-line bg-white p-4">
              <p className="text-sm text-muted">
                A stock is on this list only when its sector ETF beat both SPY and QQQ this week, and
                the five price checks pass: daily higher lows, weekly higher lows, close above the 8
                EMA, 8 EMA above the 21 EMA, and a held retest of resistance.
              </p>
              {watchlist.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No stock passed the sector check and all five price checks.</p>
              ) : (
                <div className="mt-4 flex flex-col gap-3">
                  {watchlist.map((stock) => (
                    <WatchCard key={stock.ticker} stock={stock} onSelect={setSelected} />
                  ))}
                </div>
              )}
            </div>
          </section>

          <section>
            <div className="bg-navy px-4 py-2 text-white">
              <h2 className="display text-sm font-bold tracking-wide uppercase">Near, missing a check</h2>
            </div>
            <div className="border border-t-0 border-line bg-white p-4">
              <p className="text-sm text-muted">
                These names are in a leading sector and have most of the setup. The missing check is
                listed on each row.
              </p>
              {near.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Nothing is close to the full setup.</p>
              ) : (
                <div className="mt-3 divide-y divide-line border border-line">
                  {near.map((stock) => (
                    <button
                      key={stock.ticker}
                      type="button"
                      onClick={() => setSelected(stock.ticker)}
                      className="flex w-full items-baseline justify-between gap-3 bg-paper px-3 py-2 text-left"
                    >
                      <span>
                        <span className="display font-extrabold">{stock.ticker}</span>
                        <span className="ml-2 text-sm text-navy">
                          Missing: {missingChecks(stock).join(", ")}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">
                          {stock.etfs.join(" / ")} · {stock.themes.join(", ")}
                        </span>
                      </span>
                      <span className={`num text-sm ${tone(stock.weekPct)}`}>{pct(stock.weekPct)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="overflow-hidden bg-paper">
            <div className="flex items-center justify-between bg-navy px-4 py-2 text-white">
              <h2 className="display text-sm font-bold tracking-wide uppercase">
                Sector ETFs vs SPY and QQQ
              </h2>
              <p className="text-xs text-white/80">
                Leading: {scan.leaders.length ? scan.leaders.join(", ") : "none"}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-white text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-2 font-medium">ETF</th>
                    <th className="px-3 py-2 font-medium">Theme</th>
                    <th className="px-3 py-2 font-medium">Week</th>
                    <th className="px-3 py-2 font-medium">vs SPY</th>
                    <th className="px-3 py-2 font-medium">vs QQQ</th>
                    <th className="px-3 py-2 font-medium">Week rank</th>
                  </tr>
                </thead>
                <tbody>
                  {scan.etfs.map((etf) => (
                    <tr
                      key={etf.ticker}
                      className="cursor-pointer border-t border-line hover:bg-white"
                      onClick={() => setSelected(etf.ticker)}
                    >
                      <td className="display px-4 py-2 text-sm font-bold text-navy">{etf.ticker}</td>
                      <td className="px-3 py-2 text-muted">{etf.themes.join(", ")}</td>
                      <td className={`num px-3 py-2 ${tone(etf.weekPct)}`}>{pct(etf.weekPct)}</td>
                      <td className={`num px-3 py-2 ${tone(etf.vsSpyWeek)}`}>{pct(etf.vsSpyWeek)}</td>
                      <td className={`num px-3 py-2 ${tone(etf.vsQqqWeek)}`}>{pct(etf.vsQqqWeek)}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{rsLabel(etf.weekRs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-paper">
            <div className="flex flex-col gap-3 bg-navy px-4 py-3 text-white md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="display text-sm font-bold tracking-wide uppercase">All stocks</h2>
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
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-white text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-2 font-medium">Stock</th>
                    <th className="px-3 py-2 font-medium">Week</th>
                    <th className="px-3 py-2 font-medium">Sector</th>
                    <th className="px-3 py-2 font-medium">Daily lows</th>
                    <th className="px-3 py-2 font-medium">Weekly lows</th>
                    <th className="px-3 py-2 font-medium">8 EMA</th>
                    <th className="px-3 py-2 font-medium">8 / 21</th>
                    <th className="px-3 py-2 font-medium">Retest</th>
                    <th className="px-3 py-2 font-medium">List</th>
                  </tr>
                </thead>
                <tbody>
                  {stocks.map((stock) => (
                    <tr
                      key={stock.ticker}
                      className="cursor-pointer border-t border-line hover:bg-white"
                      onClick={() => setSelected(stock.ticker)}
                    >
                      <td className="px-4 py-2">
                        <div className="display font-extrabold">{stock.ticker}</div>
                        <div className="max-w-[180px] truncate text-xs text-muted">
                          {stock.etfs.join(" / ")}
                        </div>
                      </td>
                      <td className={`num px-3 py-2 ${tone(stock.weekPct)}`}>{pct(stock.weekPct)}</td>
                      <td className="px-3 py-2">{stock.checklist.leadingSector ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">{stock.checklist.dailyHigherLows ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">{stock.checklist.weeklyHigherLows ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">{stock.checklist.ema8 ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">{stock.checklist.cross ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">{stock.checklist.retest ? "Pass" : "—"}</td>
                      <td className="px-3 py-2">
                        {stock.confirmed ? "Watchlist" : stock.near ? "Near" : statusLabel(stock.status)}
                      </td>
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

function WatchCard({
  stock,
  onSelect,
}: {
  stock: StockScan;
  onSelect: (ticker: string) => void;
}) {
  const missing = missingChecks(stock);
  return (
    <button
      type="button"
      onClick={() => onSelect(stock.ticker)}
      className="border border-line bg-paper px-4 py-3 text-left"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="display text-lg font-extrabold">{stock.ticker}</span>
        <span className={`num text-sm ${tone(stock.weekPct)}`}>{pct(stock.weekPct)}</span>
      </div>
      <p className="mt-1 text-xs text-muted">
        {stock.etfs.join(" / ")} · {stock.themes.join(", ")}
      </p>
      <p className="mt-2 text-sm font-semibold text-navy">
        {stock.confirmed
          ? "On the watchlist because the sector is leading and all five price checks passed."
          : `Not on the watchlist. Missing: ${missing.join(", ")}.`}
      </p>
      <div className="mt-2">
        <CheckPills stock={stock} />
      </div>
      <p className="mt-2 text-sm">
        Close {px(stock.close)}
        {stock.resistance != null ? ` · resistance ${px(stock.resistance)}` : ""}
      </p>
      <p className="mt-1 text-xs text-muted">{stock.risk}</p>
    </button>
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

        {stock ? (
          <div className="mt-4 border border-line bg-paper p-3">
            <p className="text-sm font-semibold text-navy">
              {stock.confirmed
                ? "On the watchlist because the sector is leading and all five price checks passed."
                : `Not on the watchlist. Missing: ${missingChecks(stock).join(", ") || "none"}.`}
            </p>
            <div className="mt-2">
              <CheckPills stock={stock} />
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="bg-paper p-3">
            Week <span className={`num ${tone(item.weekPct)}`}>{pct(item.weekPct)}</span>
          </div>
          <div className="bg-paper p-3">
            Month <span className={`num ${tone(item.monthPct)}`}>{pct(item.monthPct)}</span>
          </div>
          <div className="bg-paper p-3">
            8 EMA <span className="num">{px(item.ema8)}</span>
          </div>
          <div className="bg-paper p-3">
            21 EMA <span className="num">{px(item.ema21)}</span>
          </div>
        </div>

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
          <p className="mt-1 text-muted">
            Daily lows: {item.dailyLows.map((low) => `${low.date.slice(5)} ${px(low.low)}`).join(" → ")}
          </p>
          <p className="text-muted">
            Weekly lows: {item.weeklyLows.map((week) => `${week.date.slice(5)} ${px(week.low)}`).join(" → ")}
          </p>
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
