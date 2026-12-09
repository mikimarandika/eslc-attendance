import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: RouteContext) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const className = typeof body.className === "string" ? body.className.trim() : "";
    const parentName = typeof body.parentName === "string" ? body.parentName.trim() : "";
    const parentPhoneRaw = typeof body.parentPhone === "string" ? body.parentPhone.trim() : "";

    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return NextResponse.json({ error: "ID siswa tidak valid." }, { status: 400 });
    }
    if (!name || name.length > 100) {
      return NextResponse.json({ error: "Nama siswa wajib diisi (maksimal 100 karakter)." }, { status: 400 });
    }
    if (!className || className.length > 50) {
      return NextResponse.json({ error: "Kelas wajib diisi (maksimal 50 karakter)." }, { status: 400 });
    }
    if (parentName.length > 100) {
      return NextResponse.json({ error: "Nama orang tua terlalu panjang." }, { status: 400 });
    }

    const parentPhone = normalizeWhatsAppNumber(parentPhoneRaw);
    const { data, error } = await getSupabase()
      .from("students")
      .update({
        name,
        class_name: className,
        parent_name: parentName || null,
        parent_phone: parentPhone
      })
      .eq("id", id)
      .select("id,student_number,name,class_name,parent_name,parent_phone,created_at")
      .single();

    if (error) throw error;
    return NextResponse.json({ student: data });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Gagal memperbarui data siswa."
    }, { status: 400 });
  }
}
