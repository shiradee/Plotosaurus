// Retell's agent webhook for the "Plottie booker" agent. We act on call_ended.
import { verifyRetell } from "@/lib/retell";
import { callEnded } from "@/lib/booking";

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyRetell(raw, req.headers.get("x-retell-signature"))) return new Response("Not authorized", { status: 401 });
  let body: { event?: string; call?: Parameters<typeof callEnded>[0] } = {};
  try { body = JSON.parse(raw); } catch {}
  if (body.event === "call_ended" && body.call) await callEnded(body.call);
  return new Response(null, { status: 204 });
}
