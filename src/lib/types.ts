export type Bar = {
  date: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
};

export type SwingLow = {
  date: string;
  low: number;
};

export type GroupId =
  | "benchmark"
  | "ai"
  | "power"
  | "frontier"
  | "health";

export type Theme = {
  id: string;
  name: string;
  blurb: string;
  group: GroupId;
  etfs: string[];
  stocks: string[];
};

export type SetupStatus =
  | "retest_held"
  | "waiting_retest"
  | "failed_break"
  | "under_resistance"
  | "no_level";

export type RelativeStrength = "both" | "qqq" | "spy" | "neither";

export type QuoteScan = {
  ticker: string;
  name: string;
  kind: "benchmark" | "etf" | "stock";
  themes: string[];
  etfs: string[];
  lastDate: string;
  close: number;
  weekPct: number | null;
  monthPct: number | null;
  weekBaseDate: string | null;
  monthBaseDate: string | null;
  volume: number;
  avgVolume20: number | null;
  thinVolume: boolean;
  ema8: number;
  ema21: number;
  aboveEma8: boolean;
  reclaimedEma8: boolean;
  ema8AboveEma21: boolean;
  crossDate: string | null;
  crossAge: number | null;
  dailyHigherLows: boolean;
  weeklyHigherLows: boolean;
  dailyLows: SwingLow[];
  weeklyLows: SwingLow[];
  resistance: number | null;
  resistanceDate: string | null;
  sessionHigh20: number | null;
  status: SetupStatus;
  breakDate: string | null;
  retestDate: string | null;
  retestLow: number | null;
  bars: Bar[];
};

export type EtfScan = QuoteScan & {
  vsSpyWeek: number | null;
  vsQqqWeek: number | null;
  vsSpyMonth: number | null;
  vsQqqMonth: number | null;
  weekRs: RelativeStrength;
  monthRs: RelativeStrength;
};

export type StockScan = QuoteScan & {
  leadingSector: boolean;
  checklist: {
    leadingSector: boolean;
    dailyHigherLows: boolean;
    weeklyHigherLows: boolean;
    ema8: boolean;
    cross: boolean;
    retest: boolean;
  };
  confirmed: boolean;
  near: boolean;
  risk: string;
};

export type ScanResult = {
  asOf: string;
  fetchedAt: string;
  weekLabel: string;
  monthLabel: string;
  sessionCount: number;
  thinSession: boolean;
  rules: string[];
  benchmarks: QuoteScan[];
  etfs: EtfScan[];
  stocks: StockScan[];
  leaders: string[];
  watchlist: string[];
  near: string[];
  failed: string[];
};
