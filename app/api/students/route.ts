import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const students = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await getSupabase()
        .from("students")
        .select("id,student_number,name,class_name,parent_name,parent_phone,created_at")
        .order("student_number", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      students.push(...(data || []));
      if (!data || data.length < pageSize) break;
    }
    return NextResponse.json({ students });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengambil data siswa." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const className = typeof body.className === "string" ? body.className.trim() : "";
    const parentName = typeof body.parentName === "string" ? body.parentName.trim() : "";
    const parentPhoneRaw = typeof body.parentPhone === "string" ? body.parentPhone.trim() : "";
    if (!name || name.length > 100) return NextResponse.json({ error: "Nama siswa wajib diisi (maksimal 100 karakter)." }, { status: 400 });
    if (!className || className.length > 50) return NextResponse.json({ error: "Kelas wajib diisi (maksimal 50 karakter)." }, { status: 400 });
    if (parentName.length > 100) return NextResponse.json({ error: "Nama orang tua terlalu panjang." }, { status: 400 });
    const parentPhone = normalizeWhatsAppNumber(parentPhoneRaw);
    const qrToken = randomBytes(32).toString("base64url");
    const { data, error } = await getSupabase()
      .from("students")
      .insert({ name, class_name: className, parent_name: parentName || null, parent_phone: parentPhone, qr_token: qrToken })
      .select("id,student_number,name,class_name,parent_name,parent_phone,created_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ student: data, qrToken }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal menyimpan siswa." }, { status: 400 });
  }
}
