import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (error || claims?.is_anonymous !== true || typeof claims.sub !== "string") {
    return NextResponse.json({ error: "Sesi pengunjung diperlukan." }, { status: 401 });
  }

  const sharedSecret = process.env.TURN_SHARED_SECRET;
  const urls = (process.env.TURN_URLS ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);

  if (!sharedSecret || urls.length === 0 || urls.some((url) => !/^turns?:[^\s]+$/i.test(url))) {
    return NextResponse.json({ error: "TURN belum dikonfigurasi." }, { status: 503 });
  }

  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60;
  const username = `${expiresAt}:${claims.sub}`;
  const credential = createHmac("sha1", sharedSecret).update(username).digest("base64");

  return NextResponse.json(
    { urls, username, credential, expiresAt },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
