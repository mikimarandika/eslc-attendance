import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { displayDate, jakartaDate, jakartaTime } from "@/lib/jakarta";
import { getSupabase } from "@/lib/supabase";
import { sendAttendanceWhatsApp } from "@/lib/whatsapp";

export const runtime = "nodejs";

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const from = request.nextUrl.searchParams.get("from");
    const to = request.nextUrl.searchParams.get("to");
    const selectedDate = request.nextUrl.searchParams.get("date") || jakartaDate();

    if (from || to) {
      if (!from || !to || !isValidIsoDate(from) || !isValidIsoDate(to) || from > to) {
        return NextResponse.json({ error: "Rentang tanggal tidak valid." }, { status: 400 });
      }
    } else if (!isValidIsoDate(selectedDate)) {
      return NextResponse.json({ error: "Format tanggal tidak valid." }, { status: 400 });
    }

    const attendance = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      let query = getSupabase()
        .from("attendance")
        .select("id,attendance_date,checked_in_at,whatsapp_message,whatsapp_status,whatsapp_error,students(id,student_number,name,class_name,parent_phone,parent_name)")
        .order("attendance_date", { ascending: false })
        .order("checked_in_at", { ascending: false });
      if (from && to) query = query.gte("attendance_date", from).lte("attendance_date", to);
      else query = query.eq("attendance_date", selectedDate);
      const { data, error } = await query.range(offset, offset + pageSize - 1);
      if (error) throw error;
      attendance.push(...(data || []));
      if (!data || data.length < pageSize) break;
    }
    return NextResponse.json({ attendance, date: selectedDate, from: from || null, to: to || null });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mengambil presensi." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const body = await request.json();
    const token = typeof body.qrToken === "string" ? body.qrToken.trim() : "";
    if (!token || token.length > 200) return NextResponse.json({ error: "QR Code tidak valid." }, { status: 400 });

    const supabase = getSupabase();
    const { data: student, error: studentError } = await supabase
      .from("students")
      .select("id,student_number,name,class_name,parent_name,parent_phone")
      .eq("qr_token", token)
      .single();
    if (studentError || !student) return NextResponse.json({ error: "QR Code tidak dikenal. Periksa QR siswa." }, { status: 404 });

    const now = new Date();
    const date = jakartaDate(now);
    const time = jakartaTime(now);
    const message = `Halo ${student.parent_name || "Bapak/Ibu"}, kami informasikan bahwa ${student.name} telah hadir di ESLC pada ${displayDate(date)} pukul ${time} WIB.`;

    const { data: record, error: insertError } = await supabase
      .from("attendance")
      .insert({
        student_id: student.id,
        attendance_date: date,
        checked_in_at: now.toISOString(),
        whatsapp_message: message,
        whatsapp_status: "pending"
      })
      .select("id")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({ error: `${student.name} sudah tercatat hadir hari ini (${displayDate(date)}).` }, { status: 409 });
      }
      throw insertError;
    }

    const whatsapp = await sendAttendanceWhatsApp({
      to: student.parent_phone,
      studentName: student.name,
      date: displayDate(date),
      time
    });
    const { error: updateError } = await supabase.from("attendance").update({
      whatsapp_status: whatsapp.status,
      whatsapp_message_id: whatsapp.messageId || null,
      whatsapp_error: whatsapp.error || null
    }).eq("id", record.id);
    if (updateError) console.error("Gagal memperbarui status WhatsApp:", updateError.message);

    return NextResponse.json({
      ok: true,
      student: { name: student.name, className: student.class_name, parentPhone: student.parent_phone, studentNumber: student.student_number },
      attendance: { id: record.id, date, time, message },
      whatsapp
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal mencatat kehadiran." }, { status: 500 });
  }
}
