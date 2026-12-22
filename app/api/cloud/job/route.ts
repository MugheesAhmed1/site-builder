import { NextResponse } from "next/server";
import { JOB_ID, modalConf, modalWait } from "@/lib/cloud-modal";
import { failed, fileResponse, ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// GET ?id=<job> -> the still or clip once our own free GPU has made it; 202 { ok: true, pending }
// while it is still running (ask again); or { ok: false, kind, error }. Each ask waits up to 20 s
// for the file, so a browser asks about three times a minute.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!JOB_ID.test(id)) return NextResponse.json({ ok: false, kind: "refused", error: "Unknown job" }, { status: 400 });
  const modal = modalConf();
  if (!modal) return NextResponse.json({ ok: false, kind: "busy", error: "Our GPU is not set up" }, { status: 503 });
  if (limited("cloud-job:" + ipOf(req), 30)) return tooMany();
  const r = await modalWait(modal, id, Date.now() + 20_000, req.signal, 2000);
  if (r instanceof Blob) return fileResponse(r, "application/octet-stream");
  if (r === "pending") return NextResponse.json({ ok: true, pending: true }, { status: 202, headers: { "cache-control": "no-store" } });
  return failed(r, "job");
}
