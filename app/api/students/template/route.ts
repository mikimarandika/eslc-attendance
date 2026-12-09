import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ESLC Attendance";
  workbook.subject = "Template impor data siswa";
  workbook.title = "Template Data Siswa ESLC";
  workbook.created = new Date();

  const dataSheet = workbook.addWorksheet("Data Siswa", {
    views: [{ state: "frozen", ySplit: 1 }],
    properties: { defaultRowHeight: 22 }
  });
  dataSheet.columns = [
    { header: "Nama Siswa", key: "name", width: 30 },
    { header: "Kelas/Level", key: "className", width: 20 },
    { header: "Nama Orang Tua/Wali", key: "parentName", width: 30 },
    { header: "No WhatsApp Orang Tua", key: "parentPhone", width: 25 }
  ];
  const header = dataSheet.getRow(1);
  header.height = 30;
  header.eachCell((cell) => {
    cell.font = { name: "Aptos", bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17366F" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = { bottom: { style: "medium", color: { argb: "FF3B82D0" } } };
  });
  dataSheet.autoFilter = { from: "A1", to: "D1" };
  dataSheet.getColumn("parentPhone").numFmt = "@";

  const guide = workbook.addWorksheet("Petunjuk");
  guide.columns = [{ width: 28 }, { width: 92 }];
  guide.mergeCells("A1:B1");
  guide.getCell("A1").value = "TEMPLATE IMPOR DATA SISWA — ESLC ATTENDANCE";
  guide.getCell("A1").font = { name: "Aptos Display", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
  guide.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17366F" } };
  guide.getCell("A1").alignment = { vertical: "middle" };
  guide.getRow(1).height = 34;
  const instructions = [
    ["1. Isi data", "Masukkan satu siswa per baris pada sheet Data Siswa. Jangan mengubah nama header kolom."],
    ["2. Kolom wajib", "Nama Siswa, Kelas/Level, dan No WhatsApp Orang Tua wajib diisi."],
    ["3. Nama wali", "Nama Orang Tua/Wali boleh dikosongkan bila belum tersedia."],
    ["4. Format nomor", "Gunakan nomor Indonesia, misalnya 081234567890 atau 6281234567890. Format teks disarankan."],
    ["5. Nomor siswa", "Nomor siswa dibuat otomatis dan melanjutkan nomor terakhir pada database ESLC. Tidak perlu mengisi nomor manual."],
    ["6. QR Code", "Setiap siswa baru memperoleh QR unik. Data lama, UUID, QR, dan riwayat presensinya tidak diubah."],
    ["7. Duplikat", "Baris dengan nama, kelas, dan nomor WhatsApp yang sama dengan database atau baris lain akan dilewati."],
    ["8. Format file", "Simpan sebagai Excel Workbook (*.xlsx), lalu unggah melalui menu Data Siswa."]
  ];
  instructions.forEach((values, index) => {
    const row = guide.addRow(values);
    row.height = 34;
    row.getCell(1).font = { bold: true, color: { argb: "FF17366F" } };
    row.getCell(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F5FC" } };
    row.getCell(2).alignment = { vertical: "middle", wrapText: true };
    row.eachCell((cell) => {
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE0E7F1" } },
        left: { style: "thin", color: { argb: "FFE0E7F1" } },
        right: { style: "thin", color: { argb: "FFE0E7F1" } }
      };
    });
    if (index % 2 === 1) row.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFD" } };
  });
  guide.views = [{ state: "frozen", ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="ESLC-Template-Impor-Data-Siswa.xlsx"',
      "Cache-Control": "no-store"
    }
  });
}
