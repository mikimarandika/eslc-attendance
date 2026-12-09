import { randomBytes } from "node:crypto";
import ExcelJS from "exceljs";
import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { getSupabase } from "@/lib/supabase";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_IMPORT_ROWS = 2000;
const BATCH_SIZE = 200;

type StudentImportRow = {
  name: string;
  className: string;
  parentName: string;
  parentPhone: string;
};

type ExistingStudent = {
  name: string;
  class_name: string;
  parent_phone: string;
};

function normalizeHeader(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function cellText(cell: ExcelJS.Cell): string {
  const value = cell.value;
  if (typeof value === "number") return Number.isFinite(value) ? String(Math.trunc(value)) : "";
  if (typeof value === "string") return value.trim();
  return (cell.text || "").trim();
}

function studentKey(name: string, className: string, phone: string) {
  const normalizePart = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");
  let phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.startsWith("0")) phoneDigits = `62${phoneDigits.slice(1)}`;
  else if (phoneDigits.startsWith("8")) phoneDigits = `62${phoneDigits}`;
  return `${normalizePart(name)}|${normalizePart(className)}|${phoneDigits}`;
}

function findColumn(headers: Map<number, string>, aliases: string[]) {
  for (const [column, header] of headers) {
    if (aliases.includes(header)) return column;
  }
  return undefined;
}

async function getExistingStudents(): Promise<ExistingStudent[]> {
  const supabase = getSupabase();
  const result: ExistingStudent[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from("students")
      .select("name,class_name,parent_phone")
      .order("created_at", { ascending: true }).range(offset, offset + pageSize - 1);
    if (error) throw error;
    result.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return result;
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return NextResponse.json({ error: "Akses admin diperlukan." }, { status: 401 });

  try {
    const formData = await request.formData();
    const uploaded = formData.get("file");
    if (!(uploaded instanceof File)) {
      return NextResponse.json({ error: "Pilih file Excel .xlsx terlebih dahulu." }, { status: 400 });
    }
    if (!uploaded.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json({ error: "Format file belum didukung. Gunakan Excel .xlsx." }, { status: 400 });
    }
    if (uploaded.size === 0 || uploaded.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "Ukuran file harus lebih dari 0 dan maksimal 4 MB." }, { status: 400 });
    }

    const workbook = new ExcelJS.Workbook();
    try {
      const fileBuffer = Buffer.from(await uploaded.arrayBuffer());
      await workbook.xlsx.load(fileBuffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
    } catch {
      return NextResponse.json({ error: "File tidak dapat dibaca sebagai Excel .xlsx. Unduh template ESLC lalu simpan kembali sebagai Excel Workbook." }, { status: 400 });
    }
    const worksheet = workbook.worksheets[0];
    if (!worksheet || worksheet.rowCount < 2) {
      return NextResponse.json({ error: "Sheet pertama kosong atau tidak berisi baris data." }, { status: 400 });
    }

    let headerRowNumber = 0;
    let columns: { name?: number; className?: number; parentName?: number; parentPhone?: number } = {};
    for (let rowNumber = 1; rowNumber <= Math.min(10, worksheet.rowCount); rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);
      const headers = new Map<number, string>();
      row.eachCell({ includeEmpty: false }, (cell, column) => headers.set(column, normalizeHeader(cellText(cell))));
      const candidate = {
        name: findColumn(headers, ["namasiswa", "namalengkapsiswa", "namalengkap", "nama", "name", "studentname", "fullname"]),
        className: findColumn(headers, ["kelas", "kelaslevel", "levelkelas", "class", "classname", "level"]),
        parentName: findColumn(headers, ["namaorangtua", "namaorangtuawali", "orangtua", "wali", "parentname", "guardianname"]),
        parentPhone: findColumn(headers, ["nowhatsapporangtua", "nomorwhatsapporangtua", "nomorwaorangtua", "nowaorangtua", "nohporangtuawali", "nomorhpwali", "nowhatsapp", "nomorwhatsapp", "nowa", "nomorwa", "nohp", "nohporangtua", "nomorhp", "nomortelepon", "whatsapporangtua", "whatsapp", "parentphone", "phone"])
      };
      if (candidate.name && candidate.className && candidate.parentPhone) {
        headerRowNumber = rowNumber;
        columns = candidate;
        break;
      }
    }

    if (!headerRowNumber || !columns.name || !columns.className || !columns.parentPhone) {
      return NextResponse.json({
        error: "Header kolom tidak dikenali. Minimal gunakan: Nama Siswa, Kelas/Level, dan No WhatsApp Orang Tua. Nama Orang Tua/Wali boleh dikosongkan."
      }, { status: 400 });
    }

    if (worksheet.rowCount - headerRowNumber > MAX_IMPORT_ROWS) {
      return NextResponse.json({ error: `Maksimal ${MAX_IMPORT_ROWS.toLocaleString("id-ID")} baris siswa per proses impor.` }, { status: 400 });
    }

    const parsedRows: StudentImportRow[] = [];
    const issues: Array<{ row: number; message: string }> = [];
    for (let rowNumber = headerRowNumber + 1; rowNumber <= worksheet.rowCount; rowNumber += 1) {
      const row = worksheet.getRow(rowNumber);
      const name = cellText(row.getCell(columns.name));
      const className = cellText(row.getCell(columns.className));
      const parentName = columns.parentName ? cellText(row.getCell(columns.parentName)) : "";
      const parentPhoneRaw = cellText(row.getCell(columns.parentPhone));

      if (!name && !className && !parentName && !parentPhoneRaw) continue;
      if (!name || !className || !parentPhoneRaw) {
        issues.push({ row: rowNumber, message: "Nama siswa, kelas, dan nomor WhatsApp wajib diisi." });
        continue;
      }
      if (name.length > 100 || className.length > 50 || parentName.length > 100) {
        issues.push({ row: rowNumber, message: "Panjang nama/kelas/orang tua melebihi batas yang diizinkan." });
        continue;
      }

      try {
        const parentPhone = normalizeWhatsAppNumber(parentPhoneRaw);
        parsedRows.push({ name, className, parentName, parentPhone });
      } catch (error) {
        issues.push({ row: rowNumber, message: error instanceof Error ? error.message : "Nomor WhatsApp tidak valid." });
      }
    }

    if (!parsedRows.length) {
      return NextResponse.json({
        error: "Tidak ada baris siswa valid untuk diimpor.",
        created: 0,
        duplicate: 0,
        invalid: issues.length,
        issues: issues.slice(0, 30)
      }, { status: 400 });
    }

    const existingStudents = await getExistingStudents();
    const knownKeys = new Set(existingStudents.map((student) => studentKey(student.name, student.class_name, student.parent_phone)));
    const importKeys = new Set<string>();
    const newStudents: StudentImportRow[] = [];
    let duplicate = 0;

    for (const student of parsedRows) {
      const key = studentKey(student.name, student.className, student.parentPhone);
      if (knownKeys.has(key) || importKeys.has(key)) {
        duplicate += 1;
        continue;
      }
      importKeys.add(key);
      newStudents.push(student);
    }

    let created = 0;
    let firstNumber: number | null = null;
    let lastNumber: number | null = null;
    const supabase = getSupabase();

    for (let offset = 0; offset < newStudents.length; offset += BATCH_SIZE) {
      const batch = newStudents.slice(offset, offset + BATCH_SIZE).map((student) => ({
        name: student.name,
        class_name: student.className,
        parent_name: student.parentName || null,
        parent_phone: student.parentPhone,
        qr_token: randomBytes(32).toString("base64url")
      }));
      const { data, error } = await supabase
        .from("students")
        .insert(batch)
        .select("student_number,name");
      if (error) throw error;
      const imported = data || [];
      created += imported.length;
      const numbers = imported.map((item) => Number(item.student_number)).filter(Number.isFinite);
      if (numbers.length) {
        const batchFirst = Math.min(...numbers);
        const batchLast = Math.max(...numbers);
        firstNumber = firstNumber === null ? batchFirst : Math.min(firstNumber, batchFirst);
        lastNumber = lastNumber === null ? batchLast : Math.max(lastNumber, batchLast);
      }
    }

    return NextResponse.json({
      ok: true,
      created,
      duplicate,
      invalid: issues.length,
      firstNumber,
      lastNumber,
      issues: issues.slice(0, 30),
      message: created
        ? `${created} siswa berhasil ditambahkan. Nomor siswa dilanjutkan otomatis dari database.`
        : "Tidak ada siswa baru. Semua baris valid sudah terdaftar sebagai data duplikat."
    }, { status: 200 });
  } catch (error) {
    console.error("ESLC student import failed:", error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Gagal membaca atau mengimpor file Excel."
    }, { status: 500 });
  }
}
