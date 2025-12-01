import { NextRequest } from "next/server";
import { ensureEngine, runBacktest } from "@/lib/engine";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const apiKey = process.env.ADMIN_API_KEY;
  if (apiKey && request.headers.get("x-axis-admin-key") !== apiKey) {
    return new Response("Forbidden", { status: 403 });
  }

  const { config, backtest } = await request.json();
  ensureEngine(config);
  const result = runBacktest(backtest);
  return Response.json({ ok: true, result });
}
