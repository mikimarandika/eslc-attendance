import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";

function csvCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  // Cegah spreadsheet mengeksekusi sel sebagai formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const date = request.nextUrl.searchParams.get("date");
    let query = getSupabase()
      .from("attendance")
      .select("attendance_date,checked_in_at,whatsapp_message,whatsapp_status,students(name,class_name,parent_phone)")
      .order("checked_in_at", { ascending: false });
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query = query.eq("attendance_date", date);
    const { data, error } = await query;
    if (error) throw error;
    const headers = ["No", "Nama", "Kelas", "Tanggal Masuk", "Jam Masuk (WIB)", "Pesan WhatsApp", "No WhatsApp Orang Tua", "Status WhatsApp"];
    const rows = (data || []).map((row, index) => {
      const student = Array.isArray(row.students) ? row.students[0] : row.students;
      const time = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(row.checked_in_at));
      return [index + 1, student?.name, student?.class_name, row.attendance_date, time, row.whatsapp_message, student?.parent_phone, row.whatsapp_status];
    });
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const filename = date ? `eslc-presensi-${date}.csv` : "eslc-presensi-semua.csv";
    return new NextResponse(`\uFEFF${csv}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat file ekspor." }, { status: 500 });
  }
}
