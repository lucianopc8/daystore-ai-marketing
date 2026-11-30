import { NextResponse } from "next/server";
import { features } from "@/lib/env";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function POST(req: Request) {
  if (features.supabase) {
    const sb = await createSupabaseServer();
    await sb.auth.signOut();
  }
  return NextResponse.redirect(new URL("/login", req.url), { status: 303 });
}
