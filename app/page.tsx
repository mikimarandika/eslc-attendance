"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, BookOpen, CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, ClipboardList,
  Download, FileDown, FileSpreadsheet, FileUp, GraduationCap, LogOut, MessageCircle, QrCode, RefreshCw,
  ScanLine, Search, ShieldCheck, Smartphone, UserPlus, Users, X, XCircle, Clock3, Pencil,
  Camera, CameraOff
} from "lucide-react";
import InstallAppButton from "./pwa-install";

type Student = {
  id: string;
  student_number: number;
  name: string;
  class_name: string;
  parent_name: string | null;
  parent_phone: string;
  created_at: string;
};

type AttendanceRecord = {
  id: string;
  attendance_date: string;
  checked_in_at: string;
  whatsapp_message: string;
  whatsapp_status: "sent" | "failed" | "not_configured" | "pending";
  whatsapp_error: string | null;
  students: { id: string; student_number: number; name: string; class_name: string; parent_phone: string; parent_name?: string | null } | Array<{ id: string; student_number: number; name: string; class_name: string; parent_phone: string; parent_name?: string | null }>;
};

type Notice = { kind: "success" | "error" | "info"; text: string };
type Tab = "overview" | "scan" | "students" | "attendance";
type ReportMode = "day" | "week" | "month" | "range";
type ImportSummary = { created?: number; duplicate?: number; invalid?: number; firstNumber?: number | null; lastNumber?: number | null; issues?: Array<{ row: number; message: string }> };

function jakartaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

function formatDate(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(Date.UTC(year, month - 1, day, 5)));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(new Date(value));
}

function monthBounds(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(lastDay).padStart(2, "0")}` };
}

function monthCaption(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(Date.UTC(year, monthNumber - 1, 1, 5)));
}

function toIsoDate(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

function weekBounds(dateValue: string) {
  const [year, month, day] = dateValue.split("-").map(Number);
  const selected = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (selected.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(year, month - 1, day - mondayOffset));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return { from: toIsoDate(monday), to: toIsoDate(sunday) };
}

function weekCaption(from: string, to: string) {
  return `${formatDate(from)} – ${formatDate(to)}`;
}

function studentFromRecord(record: AttendanceRecord) {
  return Array.isArray(record.students) ? record.students[0] : record.students;
}

function statusLabel(status: AttendanceRecord["whatsapp_status"]) {
  if (status === "sent") return "Terkirim";
  if (status === "failed") return "Gagal";
  if (status === "not_configured") return "Belum terhubung";
  return "Diproses";
}

export default function Home() {
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [whatsappConfigured, setWhatsappConfigured] = useState(false);
  const [senderNumber, setSenderNumber] = useState("081280788600");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [attendanceDate, setAttendanceDate] = useState(jakartaToday());
  const [calendarMonth, setCalendarMonth] = useState(jakartaToday().slice(0, 7));
  const [reportMode, setReportMode] = useState<ReportMode>("day");
  const [rangeStart, setRangeStart] = useState("");
  const [rangeEnd, setRangeEnd] = useState("");
  const [rangeAttendance, setRangeAttendance] = useState<AttendanceRecord[]>([]);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [monthAttendance, setMonthAttendance] = useState<AttendanceRecord[]>([]);
  const [monthLoading, setMonthLoading] = useState(false);
  const [weekAttendance, setWeekAttendance] = useState<AttendanceRecord[]>([]);
  const [weekLoading, setWeekLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [formBusy, setFormBusy] = useState(false);
  const [studentForm, setStudentForm] = useState({ name: "", className: "", parentName: "", parentPhone: "" });
  const [importBusy, setImportBusy] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editForm, setEditForm] = useState({ name: "", className: "", parentName: "", parentPhone: "" });
  const [cameraMessage, setCameraMessage] = useState("Kamera belum aktif. Tekan tombol mulai untuk meminta izin kamera.");
  const [qrModal, setQrModal] = useState<{ name: string; token: string; image: string } | null>(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);
  const [lastCheckin, setLastCheckin] = useState<{ name: string; date: string; time: string; whatsapp: string } | null>(null);
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const scanLockRef = useRef(false);
  const checkinHandlerRef = useRef<(token: string) => void>(() => undefined);

  const notify = useCallback((kind: Notice["kind"], text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice((current) => current?.text === text ? null : current), 6500);
  }, []);

  const loadData = useCallback(async (date = jakartaToday()) => {
    setLoadingData(true);
    try {
      const [studentResponse, attendanceResponse] = await Promise.all([
        fetch("/api/students", { cache: "no-store" }),
        fetch(`/api/attendance?date=${encodeURIComponent(date)}`, { cache: "no-store" })
      ]);
      const studentPayload = await studentResponse.json();
      const attendancePayload = await attendanceResponse.json();
      if (!studentResponse.ok) throw new Error(studentPayload.error || "Gagal memuat siswa.");
      if (!attendanceResponse.ok) throw new Error(attendancePayload.error || "Gagal memuat presensi.");
      setStudents(studentPayload.students || []);
      setAttendance(attendancePayload.attendance || []);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Tidak dapat memuat data.");
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  const reportMonthBounds = useMemo(() => monthBounds(calendarMonth), [calendarMonth]);
  const reportWeekBounds = useMemo(() => weekBounds(attendanceDate), [attendanceDate]);
  const reportRangeBounds = useMemo(() => {
    if (!rangeStart || !rangeEnd) return null;
    return rangeStart <= rangeEnd ? { from: rangeStart, to: rangeEnd } : { from: rangeEnd, to: rangeStart };
  }, [rangeStart, rangeEnd]);

  const loadMonthAttendance = useCallback(async () => {
    setMonthLoading(true);
    try {
      const response = await fetch(`/api/attendance?from=${encodeURIComponent(reportMonthBounds.from)}&to=${encodeURIComponent(reportMonthBounds.to)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal memuat rekap bulanan.");
      setMonthAttendance(payload.attendance || []);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal memuat rekap bulanan.");
    } finally {
      setMonthLoading(false);
    }
  }, [reportMonthBounds.from, reportMonthBounds.to, notify]);

  const loadWeekAttendance = useCallback(async () => {
    setWeekLoading(true);
    try {
      const response = await fetch(`/api/attendance?from=${encodeURIComponent(reportWeekBounds.from)}&to=${encodeURIComponent(reportWeekBounds.to)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal memuat rekap mingguan.");
      setWeekAttendance(payload.attendance || []);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal memuat rekap mingguan.");
    } finally {
      setWeekLoading(false);
    }
  }, [reportWeekBounds.from, reportWeekBounds.to, notify]);

  const loadRangeAttendance = useCallback(async () => {
    if (!reportRangeBounds) return;
    setRangeLoading(true);
    try {
      const response = await fetch(`/api/attendance?from=${encodeURIComponent(reportRangeBounds.from)}&to=${encodeURIComponent(reportRangeBounds.to)}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal memuat rekap rentang tanggal.");
      setRangeAttendance(payload.attendance || []);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal memuat rekap rentang tanggal.");
    } finally {
      setRangeLoading(false);
    }
  }, [reportRangeBounds, notify]);

  useEffect(() => {
    if (authenticated && tab === "attendance") void loadMonthAttendance();
  }, [authenticated, tab, loadMonthAttendance]);

  useEffect(() => {
    if (authenticated && tab === "attendance" && reportMode === "week") void loadWeekAttendance();
  }, [authenticated, tab, reportMode, loadWeekAttendance]);

  useEffect(() => {
    if (authenticated && tab === "attendance" && reportMode === "range" && reportRangeBounds) void loadRangeAttendance();
  }, [authenticated, tab, reportMode, reportRangeBounds, loadRangeAttendance]);

  useEffect(() => {
    let alive = true;
    fetch("/api/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (!alive) return;
        setAuthenticated(Boolean(payload.authenticated));
        setWhatsappConfigured(Boolean(payload.whatsappConfigured));
        setSenderNumber(payload.senderNumber || "081280788600");
      })
      .catch(() => undefined)
      .finally(() => { if (alive) setCheckingSession(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (authenticated) void loadData();
  }, [authenticated, loadData]);

  useEffect(() => {
    if (authenticated && tab === "attendance" && reportMode === "day") void loadData(attendanceDate);
  }, [attendanceDate, authenticated, tab, loadData, reportMode]);

  useEffect(() => {
    if (!scannerActive || tab !== "scan") return;
    let cancelled = false;
    let scanner: import("html5-qrcode").Html5Qrcode | null = null;

    const stopAndClear = async () => {
      if (!scanner) return;
      try {
        if (scanner.isScanning) await scanner.stop();
      } catch {
        // The camera may already have stopped; continue with DOM cleanup.
      }
      try { scanner.clear(); } catch { /* already cleared */ }
      if (scannerRef.current === scanner) scannerRef.current = null;
    };

    const begin = async () => {
      try {
        if (!window.isSecureContext) {
          throw new Error("Kamera hanya dapat digunakan melalui HTTPS. Buka alamat Vercel yang diawali https://.");
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Browser ini tidak menyediakan akses kamera. Gunakan Chrome atau Safari versi terbaru.");
        }

        setCameraMessage("Meminta izin kamera dari perangkat...");
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (cancelled) return;

        scanner = new Html5Qrcode("eslc-qr-reader", {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false
        });
        scannerRef.current = scanner;

        const devices = await Html5Qrcode.getCameras().catch(() => []);
        if (cancelled) return;
        const rearCamera = devices.find((device) => /back|rear|environment|world|belakang/i.test(device.label)) || devices[devices.length - 1];
        const preferredCamera: string | MediaTrackConstraints = rearCamera?.id || { facingMode: { ideal: "environment" } };
        const config = {
          fps: 12,
          aspectRatio: 1.333333,
          disableFlip: false,
          qrbox: (viewWidth: number, viewHeight: number) => {
            const edge = Math.max(160, Math.floor(Math.min(viewWidth, viewHeight) * 0.72));
            return { width: Math.min(edge, viewWidth - 24), height: Math.min(edge, viewHeight - 24) };
          }
        };
        const onDecoded = (decodedText: string) => {
          if (scanLockRef.current || cancelled) return;
          scanLockRef.current = true;
          checkinHandlerRef.current(decodedText);
        };

        try {
          await scanner.start(preferredCamera, config, onDecoded, () => undefined);
        } catch (firstError) {
          if (typeof preferredCamera === "string" && !cancelled) {
            // Some mobile browsers expose a camera ID that cannot be selected;
            // retry with the browser's rear-camera preference.
            await scanner.start({ facingMode: "environment" }, config, onDecoded, () => undefined);
          } else {
            throw firstError;
          }
        }
        if (cancelled) {
          await stopAndClear();
          return;
        }
        setCameraMessage("Kamera aktif. Arahkan QR siswa ke kotak pemindaian.");
      } catch (error) {
        if (!cancelled) {
          const raw = error instanceof Error ? error.message : String(error);
          let helpful = raw;
          if (/NotAllowedError|Permission|denied/i.test(raw)) helpful = "Izin kamera ditolak. Izinkan Camera/Kamera untuk situs ini melalui pengaturan browser, lalu coba lagi.";
          else if (/NotFoundError|DevicesNotFoundError/i.test(raw)) helpful = "Kamera tidak ditemukan pada perangkat ini.";
          else if (/NotReadableError|TrackStartError|Could not start video source/i.test(raw)) helpful = "Kamera sedang digunakan aplikasi lain. Tutup aplikasi kamera atau video call, lalu coba lagi.";
          setCameraMessage(helpful || "Kamera tidak dapat dibuka. Pastikan izin kamera diberikan.");
          setScannerActive(false);
          notify("error", helpful || "Kamera tidak dapat dibuka. Pastikan izin kamera diberikan.");
        }
        await stopAndClear();
      }
    };

    void begin();
    return () => {
      cancelled = true;
      if (scanner) void stopAndClear();
    };
  }, [scannerActive, tab, notify]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginBusy(true);
    try {
      const response = await fetch("/api/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Login gagal.");
      setAuthenticated(true);
      setPassword("");
      notify("success", "Selamat datang di portal admin ESLC.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Login gagal.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    setAuthenticated(false);
    setStudents([]);
    setAttendance([]);
    setMonthAttendance([]);
    setWeekAttendance([]);
    setImportSummary(null);
    setScannerActive(false);
    setTab("overview");
  }

  async function createStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormBusy(true);
    try {
      const response = await fetch("/api/students", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(studentForm)
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal menyimpan siswa.");
      const QRCode = await import("qrcode");
      const image = await QRCode.toDataURL(payload.qrToken, { width: 360, margin: 2, color: { dark: "#102c68", light: "#ffffff" }, errorCorrectionLevel: "H" });
      setQrModal({ name: payload.student.name, token: payload.qrToken, image });
      setStudentForm({ name: "", className: "", parentName: "", parentPhone: "" });
      await loadData();
      notify("success", "Data siswa tersimpan dan QR unik berhasil dibuat.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal membuat data siswa.");
    } finally {
      setFormBusy(false);
    }
  }

  async function importStudents(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImportBusy(true);
    setImportSummary(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/students/import", { method: "POST", body: formData });
      const payload = await response.json();
      if (payload && (typeof payload.created === "number" || typeof payload.invalid === "number")) {
        setImportSummary(payload);
      }
      if (!response.ok) throw new Error(payload.error || "Gagal mengimpor data siswa.");
      await loadData();
      notify("success", payload.message || `${payload.created || 0} siswa berhasil diimpor.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal mengimpor file Excel.");
    } finally {
      setImportBusy(false);
      input.value = "";
    }
  }

  function beginEditStudent(student: Student) {
    setEditingStudent(student);
    setEditForm({
      name: student.name,
      className: student.class_name,
      parentName: student.parent_name || "",
      parentPhone: student.parent_phone
    });
  }

  async function updateStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingStudent) return;
    setFormBusy(true);
    try {
      const response = await fetch(`/api/students/${editingStudent.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm)
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Gagal memperbarui data siswa.");
      setEditingStudent(null);
      await loadData();
      notify("success", `Data ${payload.student.name} berhasil diperbarui. QR Code tetap sama.`);
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Gagal memperbarui data siswa.");
    } finally {
      setFormBusy(false);
    }
  }

  async function showStudentQr(student: Student, rotate = false) {
    try {
      const response = await fetch(`/api/students/${student.id}/qr`, { method: rotate ? "POST" : "GET" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "QR tidak dapat dimuat.");
      const QRCode = await import("qrcode");
      const image = await QRCode.toDataURL(payload.qrToken, { width: 360, margin: 2, color: { dark: "#102c68", light: "#ffffff" }, errorCorrectionLevel: "H" });
      setQrModal({ name: student.name, token: payload.qrToken, image });
      if (rotate) notify("info", "QR lama sudah tidak berlaku. Cetak dan gunakan QR yang baru.");
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "QR tidak dapat dimuat.");
    }
  }

  async function handleCheckin(token: string) {
    setScanBusy(true);
    try {
      const response = await fetch("/api/attendance", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ qrToken: token })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Presensi gagal.");
      setLastCheckin({ name: payload.student.name, date: payload.attendance.date, time: payload.attendance.time, whatsapp: payload.whatsapp.status });
      notify(payload.whatsapp.status === "failed" ? "info" : "success", `${payload.student.name} berhasil dicatat hadir pukul ${payload.attendance.time} WIB.`);
      await loadData();
    } catch (error) {
      notify("error", error instanceof Error ? error.message : "Presensi gagal.");
    } finally {
      setScanBusy(false);
      setScannerActive(false);
      window.setTimeout(() => { scanLockRef.current = false; }, 1800);
    }
  }

  checkinHandlerRef.current = (token: string) => { void handleCheckin(token); };

  function stopScanner() {
    setScannerActive(false);
    scanLockRef.current = false;
    const scanner = scannerRef.current;
    if (scanner) {
      void (async () => {
        try { if (scanner.isScanning) await scanner.stop(); } catch { /* already stopped */ }
        try { scanner.clear(); } catch { /* container already cleared */ }
        if (scannerRef.current === scanner) scannerRef.current = null;
      })();
    }
  }

  const filteredStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) return students;
    return students.filter((student) => `${student.student_number} ${student.name} ${student.class_name} ${student.parent_phone}`.toLowerCase().includes(query));
  }, [students, studentSearch]);

  const attendanceTotal = attendance.length;
  const calendarAttendanceCount = useMemo(() => {
    const counts = new Map<string, number>();
    monthAttendance.forEach((record) => counts.set(record.attendance_date, (counts.get(record.attendance_date) || 0) + 1));
    return counts;
  }, [monthAttendance]);
  const calendarCells = useMemo(() => {
    const [year, monthNumber] = calendarMonth.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
    const mondayOffset = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
    return [...Array(mondayOffset).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => `${calendarMonth}-${String(index + 1).padStart(2, "0")}`)];
  }, [calendarMonth]);
  const visibleAttendance = reportMode === "month"
    ? monthAttendance
    : reportMode === "week"
      ? weekAttendance
      : reportMode === "range"
        ? rangeAttendance
        : attendance;
  const rangeReady = Boolean(reportRangeBounds);
  const exportHref = reportMode === "month"
    ? `/api/export?mode=month&month=${encodeURIComponent(calendarMonth)}`
    : reportMode === "week"
      ? `/api/export?mode=week&date=${encodeURIComponent(attendanceDate)}`
      : reportMode === "range"
        ? rangeReady ? `/api/export?mode=range&from=${encodeURIComponent(reportRangeBounds!.from)}&to=${encodeURIComponent(reportRangeBounds!.to)}` : "#"
        : `/api/export?mode=day&date=${encodeURIComponent(attendanceDate)}`;
  const currentPeriodLabel = reportMode === "day"
    ? formatDate(attendanceDate)
    : reportMode === "week"
      ? weekCaption(reportWeekBounds.from, reportWeekBounds.to)
      : reportMode === "range"
        ? rangeReady
          ? reportRangeBounds!.from === reportRangeBounds!.to
            ? formatDate(reportRangeBounds!.from)
            : weekCaption(reportRangeBounds!.from, reportRangeBounds!.to)
          : rangeStart ? `${formatDate(rangeStart)} – pilih tanggal akhir` : "Belum ada tanggal dipilih"
        : monthCaption(calendarMonth);
  const reportModeLabel = reportMode === "day" ? "Harian" : reportMode === "week" ? "Mingguan" : reportMode === "range" ? "Rentang Tanggal" : "Bulanan";
  const reportLoading = reportMode === "day" ? loadingData : reportMode === "week" ? weekLoading : reportMode === "range" ? rangeLoading : monthLoading;
  const exportDisabled = reportMode === "range" && !rangeReady;

  function selectCalendarDate(date: string) {
    if (reportMode !== "range") {
      setAttendanceDate(date);
      return;
    }

    // First click starts a new range. Second click completes it; clicking the
    // same date twice intentionally creates a single-day report.
    if (!rangeStart || rangeEnd) {
      setRangeStart(date);
      setRangeEnd("");
      setRangeAttendance([]);
      return;
    }

    if (date < rangeStart) {
      setRangeEnd(rangeStart);
      setRangeStart(date);
    } else {
      setRangeEnd(date);
    }
  }

  function resetRangeSelection() {
    setRangeStart("");
    setRangeEnd("");
    setRangeAttendance([]);
  }


  function changeCalendarMonth(offset: number) {
    const [year, monthNumber] = calendarMonth.split("-").map(Number);
    const next = new Date(Date.UTC(year, monthNumber - 1 + offset, 1));
    const nextMonth = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
    setCalendarMonth(nextMonth);
    if (reportMode !== "range") setAttendanceDate(`${nextMonth}-01`);
  }

  if (checkingSession) {
    return <main className="loading-screen"><div className="loader" /><span>Menyiapkan portal ESLC...</span></main>;
  }

  if (!authenticated) {
    return (
      <main className="login-page">
        <div className="login-glow glow-one" /><div className="login-glow glow-two" />
        <section className="login-card">
          <div className="login-brand"><img src="/eslc-logo.webp" alt="Logo ESLC English as Second Language Course" /></div>
          <div className="login-intro">
            <span className="eyebrow"><ShieldCheck size={14} /> ADMIN ACCESS PORTAL</span>
            <h1>Presensi <span>ESLC</span></h1>
            <p>Portal pengelolaan kehadiran siswa English as Second Language Course.</p>
          </div>
          <form onSubmit={handleLogin} className="login-form">
            <label htmlFor="admin-password">Password administrator</label>
            <input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Masukkan password admin" autoComplete="current-password" required />
            <button className="primary-button full-button" type="submit" disabled={loginBusy}>{loginBusy ? <span className="button-loader" /> : <ShieldCheck size={18} />} Masuk ke Dashboard</button>
          </form>
          <div className="login-foot"><span className="live-dot" /> Sistem Presensi QR Code <span>•</span> Zona WIB</div>
        </section>
        <footer className="login-footer">© {new Date().getFullYear()} ESLC · English as Second Language Course</footer>
        {notice && <div className={`toast ${notice.kind}`} role="status">{notice.kind === "error" ? <XCircle size={18} /> : <CheckCircle2 size={18} />}{notice.text}</div>}
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="side-brand"><img src="/eslc-logo.webp" alt="ESLC" /><div><strong>ESLC</strong><small>ATTENDANCE SYSTEM</small></div></div>
        <div className="side-section-label">MENU UTAMA</div>
        <nav className="side-nav" aria-label="Menu utama">
          <button className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}><Activity size={18} /> Ringkasan</button>
          <button className={tab === "scan" ? "active" : ""} onClick={() => { setTab("scan"); setScannerActive(false); }}><ScanLine size={18} /> Scan Presensi <span className="nav-pill">QR</span></button>
          <button className={tab === "students" ? "active" : ""} onClick={() => setTab("students")}><Users size={18} /> Data Siswa</button>
          <button className={tab === "attendance" ? "active" : ""} onClick={() => setTab("attendance")}><ClipboardList size={18} /> Rekap Presensi</button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="side-support"><div className="support-icon"><MessageCircle size={18} /></div><strong>WhatsApp ESLC</strong><span>{senderNumber}</span><small>Nomor bisnis pengirim</small></div>
        <button className="logout-button" onClick={() => void logout()}><LogOut size={17} /> Keluar dari Portal</button>
        <div className="side-version">ESLC Attendance · v1.2.4</div>
      </aside>
      <nav className="mobile-bottom-nav" aria-label="Navigasi utama">
        <button className={tab === "overview" ? "active" : ""} onClick={() => setTab("overview")}><Activity size={19} /><span>Ringkasan</span></button>
        <button className={tab === "scan" ? "active" : ""} onClick={() => { setTab("scan"); setScannerActive(false); }}><ScanLine size={19} /><span>Scan</span></button>
        <button className={tab === "students" ? "active" : ""} onClick={() => setTab("students")}><Users size={19} /><span>Siswa</span></button>
        <button className={tab === "attendance" ? "active" : ""} onClick={() => setTab("attendance")}><ClipboardList size={19} /><span>Rekap</span></button>
      </nav>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>ESLC Portal</span><ChevronRight size={15} /><strong>{tab === "overview" ? "Ringkasan" : tab === "scan" ? "Scan Presensi" : tab === "students" ? "Data Siswa" : "Rekap Presensi"}</strong></div>
          <div className="topbar-right"><InstallAppButton /><span className="today-chip"><CalendarDays size={15} /> {formatDate(jakartaToday())}</span><div className="admin-avatar">A</div><div className="admin-meta"><strong>Administrator</strong><small>ESLC Management</small></div></div>
        </header>

        <div className="content-wrap">
          {notice && <div className={`notice-bar ${notice.kind}`} role="status"><span>{notice.kind === "error" ? <XCircle size={18} /> : <CheckCircle2 size={18} />}</span>{notice.text}<button aria-label="Tutup notifikasi" onClick={() => setNotice(null)}><X size={16} /></button></div>}

          {tab === "overview" && <>
            <div className="page-heading"><div><span className="eyebrow">ENGLISH AS SECOND LANGUAGE COURSE</span><h1>Dashboard <span>Presensi</span></h1><p>Pantau kehadiran siswa dan aktivitas presensi ESLC.</p></div><button className="secondary-button" onClick={() => void loadData()} disabled={loadingData}><RefreshCw size={16} className={loadingData ? "spin" : ""} /> Perbarui Data</button></div>
            <div className="stats-grid">
              <StatCard icon={<Users size={21} />} label="Total Siswa" value={students.length} color="blue" note="Siswa terdaftar" />
              <StatCard icon={<CheckCircle2 size={21} />} label="Hadir Hari Ini" value={attendanceDate === jakartaToday() ? attendanceTotal : "—"} color="green" note="Berdasarkan scan QR" />
              <StatCard icon={<CalendarDays size={21} />} label="Tanggal Aktif" value={formatDate(jakartaToday())} color="red" note="Zona waktu Asia/Jakarta" compact />
              <StatCard icon={<MessageCircle size={21} />} label="WhatsApp" value={whatsappConfigured ? "Terhubung" : "Belum aktif"} color="yellow" note={whatsappConfigured ? "Konfigurasi API terdeteksi" : "Perlu konfigurasi Cloud API"} compact />
            </div>
            <div className="dashboard-grid">
              <section className="panel recent-panel"><div className="panel-heading"><div><h2>Presensi Terbaru</h2><p>Catatan kehadiran untuk hari ini</p></div><button className="text-button" onClick={() => setTab("attendance")}>Lihat semua <ChevronRight size={15} /></button></div>
                {attendance.length === 0 ? <EmptyState icon={<ClipboardList size={25} />} title="Belum ada presensi" text="Presensi siswa yang berhasil dipindai akan muncul di sini." action={<button className="primary-button small-button" onClick={() => setTab("scan")}><ScanLine size={15} /> Mulai Scan</button>} /> : <div className="table-scroll"><table><thead><tr><th>SISWA</th><th>KELAS</th><th>JAM MASUK</th><th>WHATSAPP</th></tr></thead><tbody>{attendance.slice(0, 7).map((record) => { const student = studentFromRecord(record); return <tr key={record.id}><td><div className="student-cell"><span className="student-initial">{student?.name?.slice(0, 1) || "S"}</span><strong>{student?.name || "—"}</strong></div></td><td>{student?.class_name || "—"}</td><td><span className="time-cell"><Clock3 size={14} />{formatTime(record.checked_in_at)}</span></td><td><StatusPill status={record.whatsapp_status} /></td></tr>; })}</tbody></table></div>}
              </section>
              <section className="panel quick-panel"><div className="panel-heading"><div><h2>Akses Cepat</h2><p>Fitur operasional presensi</p></div></div>
                <button className="quick-action" onClick={() => setTab("scan")}><span className="quick-icon blue-bg"><ScanLine size={20} /></span><span><strong>Scan QR Presensi</strong><small>Catat kehadiran siswa melalui kamera</small></span><ChevronRight size={17} /></button>
                <button className="quick-action" onClick={() => setTab("students")}><span className="quick-icon red-bg"><UserPlus size={20} /></span><span><strong>Tambah Siswa</strong><small>Daftarkan siswa dan buat QR unik</small></span><ChevronRight size={17} /></button>
                <button className="quick-action" onClick={() => setTab("attendance")}><span className="quick-icon yellow-bg"><FileSpreadsheet size={20} /></span><span><strong>Unduh Rekap</strong><small>Unduh laporan Excel harian atau bulanan</small></span><ChevronRight size={17} /></button>
                <div className={`integration-note ${whatsappConfigured ? "connected" : "not-connected"}`}><span className="integration-dot" /><div><strong>{whatsappConfigured ? "WhatsApp API siap" : "WhatsApp belum dikonfigurasi"}</strong><small>{whatsappConfigured ? "Notifikasi akan dikirim setelah presensi." : "Isi kredensial Cloud API untuk mengaktifkan notifikasi."}</small></div></div>
              </section>
            </div>
            <div className="info-strip"><BookOpen size={19} /><div><strong>Alur Presensi ESLC</strong><span>Daftarkan siswa → cetak QR pribadi → scan saat siswa tiba → data tersimpan dan notifikasi orang tua diproses.</span></div></div>
          </>}

          {tab === "scan" && <>
            <div className="page-heading"><div><span className="eyebrow">CHECK-IN SISWA</span><h1>Scan <span>Presensi QR</span></h1><p>Arahkan kamera ke QR Code pribadi milik siswa untuk mencatat kehadiran.</p></div><span className="secure-tag"><ShieldCheck size={16} /> Scan Admin</span></div>
            <div className="scan-layout">
              <section className="panel scan-panel"><div className="panel-heading"><div><h2>Scanner QR Code</h2><p>Gunakan kamera belakang untuk hasil terbaik</p></div><span className="camera-badge"><Smartphone size={14} /> Kamera</span></div>
                <div className={`scanner-frame ${scannerActive ? "scanner-on" : ""}`}><div id="eslc-qr-reader" className="qr-reader">{!scannerActive && <div className="scanner-placeholder"><div className="scanner-graphic"><QrCode size={65} strokeWidth={1.2} /><span className="scanner-line" /></div><strong>Kamera belum aktif</strong><small>Tekan tombol mulai untuk membuka kamera dan scan QR siswa.</small></div>}</div></div>
                <div className="scanner-controls">{!scannerActive ? <button className="primary-button" onClick={() => { scanLockRef.current = false; setScannerActive(true); }}><ScanLine size={18} /> Mulai Scan Kamera</button> : <button className="danger-button" onClick={stopScanner}><X size={17} /> Hentikan Kamera</button>}<span className="camera-hint">Pastikan browser mendapat izin akses kamera.</span></div>
                {scanBusy && <div className="scan-processing"><span className="button-loader dark-loader" /> Memproses presensi...</div>}
              </section>
              <section className="scan-side-column">
                <div className="panel scan-result-panel"><div className="panel-heading"><div><h2>Hasil Scan Terakhir</h2><p>Informasi check-in terbaru</p></div></div>
                  {lastCheckin ? <div className="last-checkin"><div className="checkin-success-icon"><Check size={27} /></div><span className="success-label">BERHASIL HADIR</span><h3>{lastCheckin.name}</h3><div className="checkin-detail"><span>Tanggal</span><strong>{formatDate(lastCheckin.date)}</strong></div><div className="checkin-detail"><span>Jam masuk</span><strong>{lastCheckin.time} WIB</strong></div><div className="checkin-detail"><span>WhatsApp</span><StatusPill status={lastCheckin.whatsapp as AttendanceRecord["whatsapp_status"]} /></div></div> : <EmptyState icon={<QrCode size={24} />} title="Menunggu scan" text="Hasil presensi akan tampil setelah QR siswa berhasil dibaca." />}
                </div>
                <div className="panel scan-instructions"><h3><ShieldCheck size={17} /> Petunjuk Presensi</h3><ol><li>Pastikan siswa sudah terdaftar di menu Data Siswa.</li><li>Buka QR Code milik siswa yang bersangkutan.</li><li>Arahkan QR ke area kamera hingga terbaca.</li><li>Sistem mencatat tanggal dan jam WIB secara otomatis.</li><li>Notifikasi WhatsApp orang tua dikirim jika API sudah aktif.</li></ol></div>
              </section>
            </div>
          </>}

          {tab === "students" && <>
            <div className="page-heading"><div><span className="eyebrow">STUDENT DIRECTORY</span><h1>Data <span>Siswa</span></h1><p>Kelola daftar siswa dan QR Code presensi masing-masing.</p></div><div className="heading-count"><GraduationCap size={19} /><strong>{students.length}</strong><span>Siswa</span></div></div>
            <section className="panel student-import-box">
              <div className="import-heading"><span className="import-icon"><FileSpreadsheet size={19} /></span><div><strong>Impor Data Siswa dari Excel</strong><small>Unggah banyak data siswa sekaligus langsung ke database ESLC.</small></div></div>
              <input ref={importFileRef} className="hidden-file-input" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={importStudents} aria-label="Pilih file Excel data siswa" />
              <button type="button" className="secondary-button import-select-button" onClick={() => importFileRef.current?.click()} disabled={importBusy || formBusy}>
                {importBusy ? <span className="button-loader dark-loader" /> : <FileUp size={17} />}{importBusy ? "Memproses file..." : "Upload Data Excel (.xlsx)"}
              </button>
              <a className="template-download" href="/api/students/template"><FileDown size={15} /> Unduh Template Excel</a>
              <p className="import-help">Nomor siswa otomatis melanjutkan nomor terakhir. QR dan riwayat presensi siswa lama tetap dipertahankan. Data duplikat akan dilewati.</p>
              {importSummary && <div className="import-summary" role="status">
                <strong>Ringkasan impor</strong>
                <div className="import-summary-stats"><span><b>{importSummary.created || 0}</b> ditambahkan</span><span><b>{importSummary.duplicate || 0}</b> duplikat</span><span><b>{importSummary.invalid || 0}</b> perlu diperbaiki</span></div>
                {typeof importSummary.firstNumber === "number" && typeof importSummary.lastNumber === "number" && <small>Nomor siswa baru: {importSummary.firstNumber}–{importSummary.lastNumber}</small>}
                {Boolean(importSummary.issues?.length) && <ul>{importSummary.issues?.slice(0, 5).map((issue) => <li key={`${issue.row}-${issue.message}`}>Baris {issue.row}: {issue.message}</li>)}</ul>}
              </div>}
            </section>
            <div className="students-layout">
              <section className="panel add-student-panel">
                <div className="panel-heading"><div><h2>Tambah Siswa Baru</h2><p>QR Code unik dibuat otomatis setelah data disimpan.</p></div><span className="form-step">01</span></div>
                <form onSubmit={createStudent} className="student-form">
                  <label>Nama lengkap siswa<input value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} placeholder="Contoh: Marcel" maxLength={100} required /></label>
                  <label>Kelas / Level<input value={studentForm.className} onChange={(e) => setStudentForm({ ...studentForm, className: e.target.value })} placeholder="Contoh: Beginner A" maxLength={50} required /></label>
                  <label>Nama orang tua / wali<input value={studentForm.parentName} onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })} placeholder="Nama orang tua / wali" maxLength={100} /></label>
                  <label>Nomor WhatsApp orang tua<input type="tel" value={studentForm.parentPhone} onChange={(e) => setStudentForm({ ...studentForm, parentPhone: e.target.value })} placeholder="083848444763" required /><small>Masukkan nomor aktif Indonesia. Sistem menormalkan ke format +62.</small></label>
                  <button type="submit" className="primary-button full-button" disabled={formBusy}>{formBusy ? <span className="button-loader" /> : <UserPlus size={17} />} Simpan Siswa & Buat QR</button>
                </form>

              </section>
              <section className="panel student-list-panel"><div className="panel-heading"><div><h2>Daftar Siswa</h2><p>{students.length} siswa terdaftar di database ESLC</p></div><button className="icon-button" onClick={() => void loadData()} aria-label="Perbarui daftar"><RefreshCw size={17} /></button></div>
                <div className="search-box"><Search size={17} /><input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Cari nomor, nama, kelas, atau WhatsApp..." /></div>
                {filteredStudents.length === 0 ? <EmptyState icon={<Users size={24} />} title="Siswa belum ditemukan" text={students.length ? "Ubah kata pencarian Anda." : "Tambahkan siswa pertama melalui formulir di samping."} /> : <div className="student-list">{filteredStudents.map((student) => <div className="student-row" key={student.id}><span className="student-avatar">{student.name.slice(0, 1).toUpperCase()}</span><div className="student-number-tag">{student.student_number}</div><div className="student-main"><strong>{student.name}</strong><small>{student.class_name} · {student.parent_phone}</small></div><div className="student-actions"><button className="qr-action" onClick={() => void showStudentQr(student)}><QrCode size={16} /> QR</button><button className="more-action edit-action" title="Ubah data siswa" aria-label={`Ubah data ${student.name}`} onClick={() => beginEditStudent(student)}><Pencil size={15} /></button><button className="more-action" title="Buat ulang QR" aria-label={`Buat ulang QR ${student.name}`} onClick={() => void showStudentQr(student, true)}><RefreshCw size={15} /></button></div></div>)}</div>}
              </section>
            </div>
          </>}

          {tab === "attendance" && <>
            <div className="page-heading"><div><span className="eyebrow">ATTENDANCE REPORT</span><h1>Rekap <span>Presensi</span></h1><p>Pilih satu tanggal atau tentukan tanggal awal dan akhir untuk mengunduh laporan Excel sesuai periode yang dibutuhkan.</p></div><a className={`primary-button anchor-button ${exportDisabled ? "is-disabled" : ""}`} href={exportDisabled ? undefined : exportHref} aria-disabled={exportDisabled} onClick={(event) => { if (exportDisabled) { event.preventDefault(); notify("info", "Pilih tanggal awal dan tanggal akhir terlebih dahulu. Klik tanggal yang sama dua kali untuk laporan satu hari."); } }}><FileSpreadsheet size={17} /> Unduh Excel {reportModeLabel}</a></div>

            <section className="panel report-calendar-panel">
              <div className="calendar-panel-top">
                <div><span className="eyebrow">FILTER LAPORAN</span><h2>Kalender Presensi</h2><p>{reportMode === "range" ? "Klik tanggal awal, lalu klik tanggal akhir. Klik tanggal yang sama dua kali untuk laporan satu hari." : "Pilih tanggal sebagai acuan laporan harian, mingguan, atau bulanan."}</p></div>
                <div className="report-mode-switch" role="group" aria-label="Mode rekap presensi">
                  <button type="button" className={reportMode === "day" ? "active" : ""} onClick={() => setReportMode("day")}><CalendarDays size={15} /> Per Hari</button>
                  <button type="button" className={reportMode === "week" ? "active" : ""} onClick={() => setReportMode("week")}><CalendarDays size={15} /> Per Minggu</button>
                  <button type="button" className={reportMode === "month" ? "active" : ""} onClick={() => setReportMode("month")}><FileSpreadsheet size={15} /> Per Bulan</button>
                  <button type="button" className={reportMode === "range" ? "active" : ""} onClick={() => setReportMode("range")}><CalendarDays size={15} /> Rentang</button>
                </div>
              </div>
              <div className="calendar-heading">
                <button type="button" className="calendar-nav-button" aria-label="Bulan sebelumnya" onClick={() => changeCalendarMonth(-1)}><ChevronLeft size={19} /></button>
                <strong>{monthCaption(calendarMonth)}</strong>
                <button type="button" className="calendar-nav-button" aria-label="Bulan berikutnya" onClick={() => changeCalendarMonth(1)}><ChevronRight size={19} /></button>
              </div>
              <div className="attendance-calendar" role="grid" aria-label={`Kalender ${monthCaption(calendarMonth)}`}>
                {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => <span className="calendar-weekday" key={day}>{day}</span>)}
                {calendarCells.map((date, index) => {
                  if (!date) return <span className="calendar-empty" key={`empty-${index}`} />;
                  const dayNumber = Number(date.slice(-2));
                  const count = calendarAttendanceCount.get(date) || 0;
                  const rangeContains = reportMode === "range" && rangeReady && date >= reportRangeBounds!.from && date <= reportRangeBounds!.to;
                  const rangeEndpoint = reportMode === "range" && (date === rangeStart || date === rangeEnd);
                  const selected = reportMode === "range" ? rangeEndpoint : date === attendanceDate;
                  const weekSelected = reportMode === "week" && date >= reportWeekBounds.from && date <= reportWeekBounds.to;
                  const today = date === jakartaToday();
                  return <button type="button" role="gridcell" aria-selected={selected || rangeContains} aria-label={`${formatDate(date)}${rangeStart === date ? ", tanggal awal" : ""}${rangeEnd === date ? ", tanggal akhir" : ""}${count ? `, ${count} presensi` : ", belum ada presensi"}`} key={date} className={`calendar-day ${selected ? "selected" : ""} ${rangeContains ? "range-selected" : ""} ${rangeStart === date && reportMode === "range" ? "range-start" : ""} ${rangeEnd === date && reportMode === "range" ? "range-end" : ""} ${weekSelected ? "week-selected" : ""} ${today ? "today" : ""} ${count ? "has-attendance" : ""}`} onClick={() => selectCalendarDate(date)}>
                    <span>{dayNumber}</span>{count > 0 && <small>{count}</small>}
                  </button>;
                })}
              </div>
              {reportMode === "range" && <div className="range-selection-panel">
                <div className="range-date-card"><small>TANGGAL AWAL</small><strong>{rangeStart ? formatDate(rangeStart) : "Belum dipilih"}</strong></div>
                <div className="range-arrow">→</div>
                <div className="range-date-card"><small>TANGGAL AKHIR</small><strong>{rangeEnd ? formatDate(rangeEnd) : "Menunggu klik kedua"}</strong></div>
                <button type="button" className="secondary-button range-reset-button" onClick={resetRangeSelection} disabled={!rangeStart && !rangeEnd}><X size={14} /> Reset</button>
              </div>}
              <div className="calendar-legend"><span><i className="legend-selected" /> Tanggal dipilih</span><span><i className="legend-attendance" /> Ada presensi</span><span><i className="legend-today" /> Hari ini</span></div>
              <div className="calendar-summary">
                <div><small>Total presensi bulan ini</small><strong>{monthAttendance.length}</strong></div>
                <div><small>Hari dengan presensi</small><strong>{calendarAttendanceCount.size}</strong></div>
                <div><small>Periode laporan</small><strong>{currentPeriodLabel}</strong></div>
              </div>
            </section>

            <section className="panel attendance-panel">
              <div className="attendance-toolbar"><div><span className="eyebrow">{reportMode === "day" ? "DAILY ATTENDANCE" : reportMode === "week" ? "WEEKLY ATTENDANCE" : reportMode === "range" ? "CUSTOM DATE RANGE" : "MONTHLY ATTENDANCE"}</span><h2>Data Kehadiran {reportModeLabel}</h2><p>{visibleAttendance.length} catatan presensi · {currentPeriodLabel}</p></div><a className={`secondary-button report-download-small ${exportDisabled ? "is-disabled" : ""}`} href={exportDisabled ? undefined : exportHref} aria-disabled={exportDisabled} onClick={(event) => { if (exportDisabled) { event.preventDefault(); notify("info", "Pilih tanggal awal dan tanggal akhir terlebih dahulu."); } }}><Download size={16} /> Unduh Excel {reportModeLabel}</a></div>
              {reportMode === "range" && !rangeReady
                ? <div className="range-prompt"><CalendarDays size={28} /><strong>{rangeStart ? "Sekarang pilih tanggal akhir" : "Pilih tanggal awal pada kalender"}</strong><p>{rangeStart ? `Tanggal awal: ${formatDate(rangeStart)}. Klik tanggal kedua untuk menyelesaikan rentang, atau klik tanggal yang sama untuk laporan satu hari.` : "Klik tanggal pertama. Setelah itu klik tanggal kedua untuk menentukan akhir periode laporan."}</p></div>
                : reportLoading ? <div className="report-loading"><span className="loader" /> Memuat rekap presensi...</div> : visibleAttendance.length === 0 ? <EmptyState icon={<ClipboardList size={26} />} title={reportMode === "day" ? "Belum ada data pada tanggal ini" : reportMode === "week" ? "Belum ada presensi pada minggu ini" : reportMode === "range" ? "Belum ada presensi pada rentang ini" : "Belum ada presensi pada bulan ini"} text={reportMode === "day" ? "Pilih tanggal lain pada kalender atau lakukan scan QR untuk mencatat kehadiran." : reportMode === "week" ? "Pilih tanggal lain pada kalender untuk melihat minggu yang berbeda." : reportMode === "range" ? "Pilih rentang tanggal lain atau lakukan scan QR untuk mengisi rekap presensi." : "Pilih bulan lain atau lakukan scan QR untuk mengisi rekap presensi."} action={<button className="secondary-button" onClick={() => setTab("scan")}><ScanLine size={16} /> Buka Scanner</button>} /> : <div className="table-scroll"><table className="attendance-table"><thead><tr><th>NO</th><th>NO. SISWA</th><th>NAMA SISWA</th><th>KELAS</th><th>TANGGAL MASUK</th><th>JAM MASUK</th><th>NO WHATSAPP</th><th>STATUS PESAN</th></tr></thead><tbody>{visibleAttendance.map((record, index) => { const student = studentFromRecord(record); return <tr key={record.id}><td className="row-number">{index + 1}</td><td className="row-number">{student?.student_number ?? "—"}</td><td><div className="student-cell"><span className="student-initial">{student?.name?.slice(0, 1) || "S"}</span><strong>{student?.name || "—"}</strong></div></td><td>{student?.class_name || "—"}</td><td>{formatDate(record.attendance_date)}</td><td><span className="time-cell"><Clock3 size={14} />{formatTime(record.checked_in_at)} WIB</span></td><td>{student?.parent_phone ? `+${student.parent_phone}` : "—"}</td><td><StatusPill status={record.whatsapp_status} /></td></tr>; })}</tbody></table></div>}
              <div className="report-foot"><span><ShieldCheck size={15} /> Data diambil langsung dari database ESLC · Zona waktu WIB.</span><a className={exportDisabled ? "is-disabled" : ""} href={exportDisabled ? undefined : exportHref} aria-disabled={exportDisabled} onClick={(event) => { if (exportDisabled) event.preventDefault(); }}><Download size={15} /> Unduh Excel {reportModeLabel}</a></div>
            </section>
          </>}
        </div>
        <footer className="app-footer"><span>© {new Date().getFullYear()} ESLC · English as Second Language Course</span><span>Presensi digital berbasis QR Code</span></footer>
      </section>

      {editingStudent && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingStudent(null); }}><section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-student-title"><button className="modal-close" onClick={() => setEditingStudent(null)} aria-label="Tutup"><X size={19} /></button><div className="modal-qr-icon"><Pencil size={21} /></div><span className="eyebrow">STUDENT PROFILE</span><h2 id="edit-student-title">Ubah Data Siswa</h2><p>Perbarui informasi siswa. QR Code yang sudah dibagikan tetap berlaku.</p><form className="student-form edit-student-form" onSubmit={updateStudent}><label>Nama lengkap siswa<input value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} maxLength={100} required /></label><label>Kelas / Level<input value={editForm.className} onChange={(event) => setEditForm({ ...editForm, className: event.target.value })} maxLength={50} required /></label><label>Nama orang tua / wali<input value={editForm.parentName} onChange={(event) => setEditForm({ ...editForm, parentName: event.target.value })} maxLength={100} /></label><label>Nomor WhatsApp orang tua<input type="tel" value={editForm.parentPhone} onChange={(event) => setEditForm({ ...editForm, parentPhone: event.target.value })} placeholder="083848444763" required /></label><div className="edit-modal-actions"><button type="button" className="secondary-button" onClick={() => setEditingStudent(null)}>Batal</button><button type="submit" className="primary-button" disabled={formBusy}>{formBusy ? <span className="button-loader" /> : <Check size={17} />} Simpan Perubahan</button></div></form></section></div>}

      {qrModal && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setQrModal(null); }}><section className="qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-title"><button className="modal-close" onClick={() => setQrModal(null)} aria-label="Tutup"><X size={19} /></button><div className="modal-qr-icon"><QrCode size={23} /></div><span className="eyebrow">STUDENT ATTENDANCE QR</span><h2 id="qr-title">{qrModal.name}</h2><p>QR Code pribadi untuk presensi ESLC. Simpan atau cetak kartu ini.</p><div className="qr-image-wrap"><img src={qrModal.image} alt={`QR presensi ${qrModal.name}`} /></div><div className="qr-caption"><ShieldCheck size={15} /> QR unik · Berlaku untuk akun siswa ini</div><a className="primary-button full-button anchor-button" href={qrModal.image} download={`ESLC-QR-${qrModal.name.replace(/[^a-z0-9-]/gi, "-")}.png`}><Download size={17} /> Download QR Code</a><button className="secondary-button full-button" onClick={() => window.print()}><FileSpreadsheet size={16} /> Cetak halaman</button></section></div>}
    </main>
  );
}

function StatCard({ icon, label, value, color, note, compact = false }: { icon: React.ReactNode; label: string; value: string | number; color: string; note: string; compact?: boolean }) {
  return <div className={`stat-card ${color}`}><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong className={compact ? "compact-value" : ""}>{value}</strong><small>{note}</small></div>;
}

function StatusPill({ status }: { status: AttendanceRecord["whatsapp_status"] }) {
  const kind = status === "sent" ? "sent" : status === "failed" ? "failed" : status === "not_configured" ? "muted" : "pending";
  return <span className={`status-pill ${kind}`}><span />{statusLabel(status)}</span>;
}

function EmptyState({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><strong>{title}</strong><p>{text}</p>{action}</div>;
}
