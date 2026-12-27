import { runScan } from "@/lib/scan";

export const maxDuration = 60;

type CacheEntry = {
  expires: number;
  payload: Awaited<ReturnType<typeof runScan>>;
};

const globalCache = globalThis as typeof globalThis & {
  __roadmapScan?: CacheEntry;
};

export async function GET(request: Request) {
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const cached = globalCache.__roadmapScan;
  if (!refresh && cached && cached.expires > Date.now()) {
    return Response.json(cached.payload);
  }

  try {
    const payload = await runScan();
    globalCache.__roadmapScan = {
      expires: Date.now() + 10 * 60 * 1000,
      payload,
    };
    return Response.json(payload);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scan failed";
    return Response.json({ error: message }, { status: 502 });
  }
}
