import type { Theme } from "./types";

export const BENCHMARKS = ["SPY", "QQQ", "IWM", "RSP"] as const;

export const THEMES: Theme[] = [
  {
    id: "ai-ecosystem",
    name: "AI Ecosystem",
    blurb: "Models, platforms, and cloud",
    group: "ai",
    etfs: ["AIQ"],
    stocks: ["MSFT", "GOOG", "AMZN", "META", "ORCL", "PLTR"],
  },
  {
    id: "semiconductors",
    name: "Semiconductors",
    blurb: "Processors and chip manufacturing",
    group: "ai",
    etfs: ["SMH", "SOXX"],
    stocks: ["NVDA", "AMD", "AVGO", "MRVL", "TSM", "ARM", "INTC", "ASML"],
  },
  {
    id: "memory",
    name: "Memory & Storage",
    blurb: "Memory chips and data storage",
    group: "ai",
    etfs: ["DRAM"],
    stocks: ["MU", "SKHY", "SNDK", "WDC", "STX"],
  },
  {
    id: "photonics",
    name: "Photonics / Optics",
    blurb: "High-speed optical data transfer",
    group: "ai",
    etfs: ["LYTE"],
    stocks: ["LITE", "COHR", "AAOI", "GLW", "CIEN"],
  },
  {
    id: "networking",
    name: "Networking & Connectivity",
    blurb: "Switches, links, and interconnects",
    group: "ai",
    etfs: ["SMH", "LYTE"],
    stocks: ["ANET", "CRDO", "ALAB", "CSCO", "APH", "MRVL"],
  },
  {
    id: "ai-cloud",
    name: "AI Cloud & Compute",
    blurb: "GPU capacity and hosting",
    group: "ai",
    etfs: ["NCLD", "WGMI"],
    stocks: ["IREN", "NBIS", "CRWV", "CIFR", "CORZ", "APLD"],
  },
  {
    id: "data-center",
    name: "Data Center Infrastructure",
    blurb: "Servers, cooling, and data centers",
    group: "ai",
    etfs: ["DTCR", "AIPO"],
    stocks: ["VRT", "SMCI", "DELL", "EQIX", "DLR"],
  },
  {
    id: "ai-software",
    name: "AI Software",
    blurb: "Enterprise software and data platforms",
    group: "ai",
    etfs: ["IGV"],
    stocks: ["PLTR", "NOW", "SNOW", "CRM", "IBM", "DDOG"],
  },
  {
    id: "cybersecurity",
    name: "Cybersecurity",
    blurb: "Security, resilience, and data protection",
    group: "ai",
    etfs: ["CIBR"],
    stocks: ["CRWD", "PANW", "RBRK", "NET", "FTNT", "ZS"],
  },
  {
    id: "power-grid",
    name: "Power Grid",
    blurb: "Electrical equipment and transmission",
    group: "power",
    etfs: ["GRID"],
    stocks: ["GEV", "ETN", "PWR", "HUBB", "POWL"],
  },
  {
    id: "power-generation",
    name: "Power Generation",
    blurb: "Electricity supply and on-site power",
    group: "power",
    etfs: ["XLU"],
    stocks: ["CEG", "VST", "TLN", "NEE", "BE"],
  },
  {
    id: "nuclear",
    name: "Nuclear & Uranium",
    blurb: "Reactors, generation, and nuclear fuel",
    group: "power",
    etfs: ["NLR", "URA"],
    stocks: ["CEG", "OKLO", "SMR", "CCJ", "UEC", "LEU"],
  },
  {
    id: "energy-storage",
    name: "Energy Storage",
    blurb: "Grid-scale batteries and storage",
    group: "power",
    etfs: ["BATT"],
    stocks: ["EOSE", "FLNC", "TSLA"],
  },
  {
    id: "copper",
    name: "Copper",
    blurb: "Conductive metal for electrification",
    group: "power",
    etfs: ["COPX"],
    stocks: ["FCX", "SCCO", "BHP"],
  },
  {
    id: "critical-minerals",
    name: "Critical Minerals",
    blurb: "Rare earths and strategic materials",
    group: "power",
    etfs: ["REMX"],
    stocks: ["MP", "UUUU", "ALB"],
  },
  {
    id: "robotics",
    name: "Robotics & Physical AI",
    blurb: "Robots, automation, and machine sensing",
    group: "frontier",
    etfs: ["BOTZ"],
    stocks: ["TSLA", "SYM", "AGLT", "TER", "ISRG", "OUST"],
  },
  {
    id: "space",
    name: "Space & Defense",
    blurb: "Launch, satellites, and autonomous systems",
    group: "frontier",
    etfs: ["ARKX"],
    stocks: ["SPCX", "RKLB", "ASTS", "ONDS", "KTOS"],
  },
  {
    id: "quantum",
    name: "Quantum Computing",
    blurb: "Quantum processors and computing systems",
    group: "frontier",
    etfs: ["QTUM"],
    stocks: ["IONQ", "RGTI", "QBTS", "IBM"],
  },
  {
    id: "biotech",
    name: "Biotechnology",
    blurb: "Drug discovery and therapeutics",
    group: "health",
    etfs: ["IBB", "XBI"],
    stocks: ["VRTX", "REGN", "AMGN", "MRNA"],
  },
  {
    id: "medtech",
    name: "Healthcare & MedTech",
    blurb: "Pharma, devices, and diagnostics",
    group: "health",
    etfs: ["XLV", "IHI"],
    stocks: ["LLY", "ISRG", "ABT", "BSX", "TMO"],
  },
];

export const GROUP_LABEL: Record<Theme["group"], string> = {
  benchmark: "Market benchmarks",
  ai: "AI & Technology",
  power: "Power & Resources",
  frontier: "Frontier Technology",
  health: "Biotech & Healthcare",
};

export function etfTickers(): string[] {
  return [...new Set(THEMES.flatMap((theme) => theme.etfs))];
}

export function stockTickers(): string[] {
  return [...new Set(THEMES.flatMap((theme) => theme.stocks))];
}

export function allTickers(): string[] {
  return [...BENCHMARKS, ...etfTickers(), ...stockTickers()];
}

export function themesForStock(ticker: string): Theme[] {
  return THEMES.filter((theme) => theme.stocks.includes(ticker));
}

export function themesForEtf(ticker: string): Theme[] {
  return THEMES.filter((theme) => theme.etfs.includes(ticker));
}
