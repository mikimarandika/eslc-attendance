import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isValidMonth(value: string) {
  if (!/^\d{4}-\d{2}$/.test(value)) return false;
  const [year, month] = value.split("-").map(Number);
  return year >= 2000 && month >= 1 && month <= 12;
}

function monthRange(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, "0")}` };
}

function dateToIso(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function weekRange(dateValue: string) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const selected = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (selected.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(year, month - 1, day - mondayOffset));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { from: dateToIso(monday), to: dateToIso(sunday) };
}

function statusText(status: string) {
  if (status === "sent") return "Terkirim";
  if (status === "failed") return "Gagal";
  if (status === "not_configured") return "Belum terhubung";
  return "Diproses";
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date(value));
}

function formatIndonesianDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(new Date(Date.UTC(year, month - 1, day, 5)));
}

async function readAttendance(from: string, to: string) {
  const supabase = getSupabase();
  const records: Array<{
    attendance_date: string;
    checked_in_at: string;
    whatsapp_message: string;
    whatsapp_status: string;
    students: {
      student_number: number;
      name: string;
      class_name: string;
      parent_name: string | null;
      parent_phone: string;
    } | Array<{
      student_number: number;
      name: string;
      class_name: string;
      parent_name: string | null;
      parent_phone: string;
    }> | null;
  }> = [];

  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("attendance")
      .select("attendance_date,checked_in_at,whatsapp_message,whatsapp_status,students(student_number,name,class_name,parent_name,parent_phone)")
      .gte("attendance_date", from)
      .lte("attendance_date", to)
      .order("attendance_date", { ascending: false })
      .order("checked_in_at", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    records.push(...(data || []) as typeof records);
    if (!data || data.length < pageSize) break;
  }
  return records;
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });
  try {
    const search = request.nextUrl.searchParams;
    const modeParam = search.get("mode");
    const legacyDate = search.get("date");
    const mode = modeParam || (legacyDate ? "day" : "month");
    let from = "";
    let to = "";
    let periodLabel = "";
    let filePeriod = "";
    let sheetName = "";

    if (mode === "day") {
      const date = search.get("date") || "";
      if (!isValidIsoDate(date)) return NextResponse.json({ error: "Tanggal ekspor tidak valid." }, { status: 400 });
      from = date;
      to = date;
      periodLabel = `Laporan harian: ${formatIndonesianDate(date)}`;
      filePeriod = date;
      sheetName = "Rekap Harian";
    } else if (mode === "week") {
      const date = search.get("date") || "";
      if (!isValidIsoDate(date)) return NextResponse.json({ error: "Tanggal acuan ekspor mingguan tidak valid." }, { status: 400 });
      ({ from, to } = weekRange(date));
      periodLabel = `Laporan mingguan: ${formatIndonesianDate(from)} – ${formatIndonesianDate(to)}`;
      filePeriod = `${from}-sd-${to}`;
      sheetName = "Rekap Mingguan";
    } else if (mode === "month") {
      const month = search.get("month") || "";
      if (!isValidMonth(month)) return NextResponse.json({ error: "Bulan ekspor tidak valid." }, { status: 400 });
      ({ from, to } = monthRange(month));
      const [year, monthNumber] = month.split("-").map(Number);
      periodLabel = `Laporan bulanan: ${new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 5)))}`;
      filePeriod = month;
      sheetName = "Rekap Bulanan";
    } else if (mode === "range") {
      const requestedFrom = search.get("from") || "";
      const requestedTo = search.get("to") || "";
      if (!isValidIsoDate(requestedFrom) || !isValidIsoDate(requestedTo)) {
        return NextResponse.json({ error: "Tanggal awal dan tanggal akhir wajib diisi dengan format yang benar." }, { status: 400 });
      }
      if (requestedFrom > requestedTo) {
        return NextResponse.json({ error: "Tanggal awal tidak boleh melewati tanggal akhir." }, { status: 400 });
      }
      from = requestedFrom;
      to = requestedTo;
      if (from === to) {
        periodLabel = `Laporan harian: ${formatIndonesianDate(from)}`;
        filePeriod = from;
        sheetName = "Rekap Harian";
      } else {
        periodLabel = `Laporan rentang tanggal: ${formatIndonesianDate(from)} – ${formatIndonesianDate(to)}`;
        filePeriod = `${from}-sd-${to}`;
        sheetName = "Rekap Rentang";
      }
    } else {
      return NextResponse.json({ error: "Mode ekspor harus harian, mingguan, bulanan, atau rentang tanggal." }, { status: 400 });
    }

    const data = await readAttendance(from, to);
    const rows = data.map((record) => {
      const student = Array.isArray(record.students) ? record.students[0] : record.students;
      return {
        studentNumber: student?.student_number ?? "",
        name: student?.name ?? "Data siswa tidak tersedia",
        className: student?.class_name ?? "—",
        date: record.attendance_date,
        time: formatTime(record.checked_in_at),
        parentName: student?.parent_name ?? "",
        parentPhone: student?.parent_phone ? `+${student.parent_phone}` : "",
        whatsappStatus: statusText(record.whatsapp_status),
        whatsappMessage: record.whatsapp_message || ""
      };
    });

    const uniqueStudents = new Set(rows.map((row) => String(row.studentNumber || row.name)));
    const sentCount = data.filter((row) => row.whatsapp_status === "sent").length;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "ESLC Attendance";
    workbook.subject = "Laporan presensi siswa";
    workbook.title = `ESLC Attendance - ${sheetName}`;
    workbook.created = new Date();
    workbook.modified = new Date();
    workbook.views = [{ x: 0, y: 0, width: 18000, height: 10000, firstSheet: 0, activeTab: 0, visibility: "visible" }];

    const worksheet = workbook.addWorksheet(sheetName, {
      views: [{ state: "frozen", ySplit: 8, xSplit: 0, showGridLines: false }],
      pageSetup: {
        paperSize: 9,
        orientation: "landscape",
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.25, right: 0.25, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
      },
      properties: { defaultRowHeight: 22 }
    });

    worksheet.columns = [
      { key: "index", width: 8 },
      { key: "studentNumber", width: 13 },
      { key: "name", width: 29 },
      { key: "className", width: 18 },
      { key: "date", width: 20 },
      { key: "time", width: 16 },
      { key: "parentName", width: 26 },
      { key: "parentPhone", width: 20 },
      { key: "whatsappStatus", width: 20 },
      { key: "whatsappMessage", width: 55 }
    ];

    worksheet.mergeCells("A1:J1");
    worksheet.getCell("A1").value = "LAPORAN PRESENSI SISWA — ESLC";
    worksheet.getCell("A1").font = { name: "Aptos Display", size: 18, bold: true, color: { argb: "FFFFFFFF" } };
    worksheet.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF102C68" } };
    worksheet.getCell("A1").alignment = { vertical: "middle", horizontal: "left" };
    worksheet.getRow(1).height = 38;

    worksheet.mergeCells("A2:J2");
    worksheet.getCell("A2").value = "English as Second Language Course · Rekap kehadiran berbasis QR Code";
    worksheet.getCell("A2").font = { name: "Aptos", size: 10, italic: true, color: { argb: "FF64748B" } };
    worksheet.getCell("A2").alignment = { vertical: "middle" };
    worksheet.getRow(2).height = 24;

    worksheet.mergeCells("A3:J3");
    worksheet.getCell("A3").value = periodLabel;
    worksheet.getCell("A3").font = { name: "Aptos", size: 11, bold: true, color: { argb: "FF17366F" } };
    worksheet.getCell("A3").alignment = { vertical: "middle" };
    worksheet.getRow(3).height = 25;

    worksheet.mergeCells("A4:J4");
    worksheet.getCell("A4").value = `Dibuat pada ${new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date())} WIB`;
    worksheet.getCell("A4").font = { name: "Aptos", size: 9, color: { argb: "FF8491A5" } };
    worksheet.getRow(4).height = 21;

    worksheet.mergeCells("A6:B6");
    worksheet.getCell("A6").value = `TOTAL PRESENSI  ${data.length}`;
    worksheet.mergeCells("C6:D6");
    worksheet.getCell("C6").value = `SISWA UNIK  ${uniqueStudents.size}`;
    worksheet.mergeCells("E6:F6");
    worksheet.getCell("E6").value = `WHATSAPP TERKIRIM  ${sentCount}`;
    worksheet.mergeCells("G6:J6");
    worksheet.getCell("G6").value = `RENTANG DATA  ${from} s.d. ${to}`;
    for (const address of ["A6", "C6", "E6", "G6"]) {
      const cell = worksheet.getCell(address);
      cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: "FF17366F" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEAF2FC" } };
      cell.alignment = { vertical: "middle", horizontal: "left" };
      cell.border = { top: { style: "thin", color: { argb: "FFD7E3F2" } }, bottom: { style: "thin", color: { argb: "FFD7E3F2" } } };
    }
    worksheet.getRow(6).height = 28;

    const headerRowNumber = 8;
    const headers = ["NO", "NO. SISWA", "NAMA SISWA", "KELAS / LEVEL", "TANGGAL MASUK", "JAM MASUK (WIB)", "NAMA ORANG TUA / WALI", "NO WHATSAPP ORANG TUA", "STATUS WHATSAPP", "PESAN NOTIFIKASI"];
    const headerRow = worksheet.getRow(headerRowNumber);
    headerRow.values = headers;
    headerRow.height = 32;
    headerRow.eachCell((cell) => {
      cell.font = { name: "Aptos", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4F91" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: "FF163C72" } },
        bottom: { style: "medium", color: { argb: "FF7FB3F1" } },
        left: { style: "thin", color: { argb: "FF3C669B" } },
        right: { style: "thin", color: { argb: "FF3C669B" } }
      };
    });

    rows.forEach((record, index) => {
      const row = worksheet.addRow([
        index + 1,
        record.studentNumber,
        record.name,
        record.className,
        formatIndonesianDate(record.date),
        record.time,
        record.parentName,
        record.parentPhone,
        record.whatsappStatus,
        record.whatsappMessage
      ]);
      row.height = 28;
      row.eachCell((cell, columnNumber) => {
        cell.font = { name: "Aptos", size: 9, color: { argb: "FF27364B" } };
        cell.alignment = { vertical: "middle", horizontal: columnNumber <= 2 || columnNumber === 6 || columnNumber === 9 ? "center" : "left", wrapText: columnNumber === 10 };
        cell.border = {
          bottom: { style: "hair", color: { argb: "FFDDE5EF" } },
          left: { style: "hair", color: { argb: "FFE6EBF2" } },
          right: { style: "hair", color: { argb: "FFE6EBF2" } }
        };
        if (index % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F8FC" } };
      });
      const statusCell = row.getCell(9);
      const statusColor = record.whatsappStatus === "Terkirim" ? "FFE7F7EF" : record.whatsappStatus === "Gagal" ? "FFFFEEEE" : "FFFFF7E6";
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: statusColor } };
      statusCell.font = { name: "Aptos", size: 9, bold: true, color: { argb: record.whatsappStatus === "Terkirim" ? "FF137A4B" : record.whatsappStatus === "Gagal" ? "FFB4232F" : "FF986B16" } };
    });

    const lastRow = Math.max(headerRowNumber, headerRowNumber + rows.length);
    worksheet.autoFilter = { from: `A${headerRowNumber}`, to: `J${lastRow}` };
    worksheet.getColumn(8).numFmt = "@";
    worksheet.getColumn(10).alignment = { vertical: "middle", wrapText: true };
    worksheet.pageSetup.printArea = `A1:J${lastRow}`;
    worksheet.headerFooter.oddFooter = "&LESLC Attendance&CHalaman &P dari &N&RInternal";
    worksheet.getCell(`A${lastRow + 2}`).value = "Catatan: Data diambil langsung dari database ESLC. Waktu presensi menggunakan zona Asia/Jakarta (WIB).";
    worksheet.mergeCells(`A${lastRow + 2}:J${lastRow + 2}`);
    worksheet.getCell(`A${lastRow + 2}`).font = { name: "Aptos", size: 9, italic: true, color: { argb: "FF7B8798" } };
    worksheet.getCell(`A${lastRow + 2}`).alignment = { wrapText: true };

    const buffer = await workbook.xlsx.writeBuffer();
    const periodName = mode === "day" || (mode === "range" && from === to)
      ? "Harian"
      : mode === "week"
        ? "Mingguan"
        : mode === "range"
          ? "Rentang"
          : "Bulanan";
    const fileName = `ESLC-Rekap-${periodName}-${filePeriod}.xlsx`;
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    console.error("ESLC attendance export failed:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat file Excel." }, { status: 500 });
  }
}
