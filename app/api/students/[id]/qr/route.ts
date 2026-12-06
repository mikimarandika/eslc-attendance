import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const { id } = await context.params;
    const { data, error } = await getSupabase().from("students").select("id,name,qr_token").eq("id", id).single();
    if (error) throw error;
    return NextResponse.json({ studentId: data.id, name: data.name, qrToken: data.qr_token });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "QR siswa tidak ditemukan." }, { status: 404 });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const { id } = await context.params;
    const qrToken = randomBytes(32).toString("base64url");
    const { error } = await getSupabase().from("students").update({ qr_token: qrToken }).eq("id", id);
    if (error) throw error;
    return NextResponse.json({ qrToken });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal memperbarui QR." }, { status: 400 });
  }
}
